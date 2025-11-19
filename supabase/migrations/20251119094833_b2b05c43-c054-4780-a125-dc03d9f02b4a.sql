-- Fix ambiguous commission_amount reference in process_referral_reward function
CREATE OR REPLACE FUNCTION public.process_referral_reward()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  referrer_user_id UUID;
  calculated_commission DECIMAL(10,2);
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
      calculated_commission := NEW.amount * commission_rate;
      
      -- Add money to referrer's balance
      UPDATE profiles
      SET referral_balance = referral_balance + calculated_commission
      WHERE id = referrer_user_id;
      
      -- Update referral record
      UPDATE referrals
      SET purchase_completed = true,
          commission_amount = calculated_commission,
          rewarded_at = now()
      WHERE referrer_id = referrer_user_id
        AND referred_id = NEW.user_id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;