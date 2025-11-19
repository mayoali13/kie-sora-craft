-- Add referral code to profiles table
ALTER TABLE public.profiles ADD COLUMN referral_code TEXT UNIQUE;
ALTER TABLE public.profiles ADD COLUMN referred_by UUID REFERENCES public.profiles(id);
ALTER TABLE public.profiles ADD COLUMN referral_earnings INTEGER DEFAULT 0;

-- Create referrals tracking table
CREATE TABLE public.referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referred_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reward_amount INTEGER DEFAULT 0,
  purchase_completed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  rewarded_at TIMESTAMP WITH TIME ZONE,
  UNIQUE(referrer_id, referred_id)
);

-- Enable RLS
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

-- RLS Policies for referrals
CREATE POLICY "Users can view their own referrals"
ON public.referrals
FOR SELECT
USING (auth.uid() = referrer_id);

CREATE POLICY "System can insert referrals"
ON public.referrals
FOR INSERT
WITH CHECK (true);

CREATE POLICY "System can update referrals"
ON public.referrals
FOR UPDATE
USING (true);

-- Function to generate unique referral code
CREATE OR REPLACE FUNCTION generate_referral_code()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_code TEXT;
  code_exists BOOLEAN;
BEGIN
  LOOP
    -- Generate 8 character alphanumeric code
    new_code := upper(substring(md5(random()::text || clock_timestamp()::text) from 1 for 8));
    
    -- Check if code already exists
    SELECT EXISTS(SELECT 1 FROM profiles WHERE referral_code = new_code) INTO code_exists;
    
    -- Exit loop if code is unique
    EXIT WHEN NOT code_exists;
  END LOOP;
  
  RETURN new_code;
END;
$$;

-- Function to handle referral rewards when purchase is made
CREATE OR REPLACE FUNCTION process_referral_reward()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  referrer_user_id UUID;
  reward_coins INTEGER := 50; -- Reward amount in coins
BEGIN
  -- Only process if payment is completed/verified
  IF NEW.status = 'verified' AND OLD.status != 'verified' THEN
    -- Get the referrer if user was referred
    SELECT referred_by INTO referrer_user_id
    FROM profiles
    WHERE id = NEW.user_id AND referred_by IS NOT NULL;
    
    IF referrer_user_id IS NOT NULL THEN
      -- Add coins to referrer
      UPDATE profiles
      SET coins = coins + reward_coins,
          referral_earnings = referral_earnings + reward_coins
      WHERE id = referrer_user_id;
      
      -- Update referral record
      UPDATE referrals
      SET purchase_completed = true,
          reward_amount = reward_coins,
          rewarded_at = now()
      WHERE referrer_id = referrer_user_id
        AND referred_id = NEW.user_id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Trigger to process referral rewards on payment verification
CREATE TRIGGER on_payment_verified
AFTER UPDATE ON payment_transactions
FOR EACH ROW
EXECUTE FUNCTION process_referral_reward();

-- Update handle_new_user function to generate referral code
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert profile with referral code
  INSERT INTO public.profiles (id, email, referral_code)
  VALUES (NEW.id, NEW.email, generate_referral_code());
  
  -- Assign default user role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user');
  
  RETURN NEW;
END;
$$;