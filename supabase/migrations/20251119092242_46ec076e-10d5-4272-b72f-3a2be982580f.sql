-- Update profiles table for money earnings
ALTER TABLE public.profiles DROP COLUMN IF EXISTS referral_earnings;
ALTER TABLE public.profiles ADD COLUMN referral_balance DECIMAL(10,2) DEFAULT 0.00;

-- Update referrals table to track money
ALTER TABLE public.referrals ADD COLUMN commission_amount DECIMAL(10,2) DEFAULT 0.00;
ALTER TABLE public.referrals DROP COLUMN IF EXISTS reward_amount;

-- Create withdrawals table
CREATE TABLE public.withdrawals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount DECIMAL(10,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  payment_method TEXT,
  payment_details JSONB,
  requested_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  processed_at TIMESTAMP WITH TIME ZONE,
  processed_by UUID REFERENCES public.profiles(id),
  notes TEXT,
  CHECK (amount > 0),
  CHECK (status IN ('pending', 'approved', 'rejected', 'completed'))
);

-- Enable RLS
ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;

-- RLS Policies for withdrawals
CREATE POLICY "Users can view their own withdrawals"
ON public.withdrawals
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own withdrawal requests"
ON public.withdrawals
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all withdrawals"
ON public.withdrawals
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update withdrawals"
ON public.withdrawals
FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Update referral reward function to calculate 30% commission
CREATE OR REPLACE FUNCTION process_referral_reward()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  referrer_user_id UUID;
  commission_amount DECIMAL(10,2);
  commission_rate DECIMAL(3,2) := 0.30; -- 30% commission
BEGIN
  -- Only process if payment is completed/verified
  IF NEW.status = 'verified' AND OLD.status != 'verified' THEN
    -- Get the referrer if user was referred
    SELECT referred_by INTO referrer_user_id
    FROM profiles
    WHERE id = NEW.user_id AND referred_by IS NOT NULL;
    
    IF referrer_user_id IS NOT NULL THEN
      -- Calculate 30% commission
      commission_amount := NEW.amount * commission_rate;
      
      -- Add money to referrer's balance
      UPDATE profiles
      SET referral_balance = referral_balance + commission_amount
      WHERE id = referrer_user_id;
      
      -- Update referral record
      UPDATE referrals
      SET purchase_completed = true,
          commission_amount = commission_amount,
          rewarded_at = now()
      WHERE referrer_id = referrer_user_id
        AND referred_id = NEW.user_id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Function to request withdrawal
CREATE OR REPLACE FUNCTION request_withdrawal(
  withdrawal_amount DECIMAL(10,2),
  payment_method_param TEXT,
  payment_details_param JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_balance DECIMAL(10,2);
  withdrawal_id UUID;
BEGIN
  -- Check user's balance
  SELECT referral_balance INTO user_balance
  FROM profiles
  WHERE id = auth.uid();
  
  -- Validate sufficient balance
  IF user_balance < withdrawal_amount THEN
    RAISE EXCEPTION 'Insufficient balance. Available: %, Requested: %', user_balance, withdrawal_amount;
  END IF;
  
  -- Minimum withdrawal amount check
  IF withdrawal_amount < 10.00 THEN
    RAISE EXCEPTION 'Minimum withdrawal amount is $10.00';
  END IF;
  
  -- Create withdrawal request
  INSERT INTO withdrawals (user_id, amount, payment_method, payment_details)
  VALUES (auth.uid(), withdrawal_amount, payment_method_param, payment_details_param)
  RETURNING id INTO withdrawal_id;
  
  -- Deduct from balance (pending approval)
  UPDATE profiles
  SET referral_balance = referral_balance - withdrawal_amount
  WHERE id = auth.uid();
  
  RETURN withdrawal_id;
END;
$$;

-- Admin function to process withdrawal
CREATE OR REPLACE FUNCTION admin_process_withdrawal(
  withdrawal_id_param UUID,
  new_status TEXT,
  admin_notes TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  withdrawal_amount DECIMAL(10,2);
  withdrawal_user_id UUID;
BEGIN
  -- Only allow admins
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN FALSE;
  END IF;
  
  -- Validate status
  IF new_status NOT IN ('approved', 'rejected', 'completed') THEN
    RETURN FALSE;
  END IF;
  
  -- Get withdrawal details
  SELECT amount, user_id INTO withdrawal_amount, withdrawal_user_id
  FROM withdrawals
  WHERE id = withdrawal_id_param;
  
  -- If rejected, refund the amount
  IF new_status = 'rejected' THEN
    UPDATE profiles
    SET referral_balance = referral_balance + withdrawal_amount
    WHERE id = withdrawal_user_id;
  END IF;
  
  -- Update withdrawal status
  UPDATE withdrawals
  SET status = new_status,
      processed_at = now(),
      processed_by = auth.uid(),
      notes = admin_notes
  WHERE id = withdrawal_id_param;
  
  RETURN TRUE;
END;
$$;