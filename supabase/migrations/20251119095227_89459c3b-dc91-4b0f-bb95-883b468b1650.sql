-- Add coins field to pricing_plans
ALTER TABLE public.pricing_plans 
ADD COLUMN coins INTEGER NOT NULL DEFAULT 0;

-- Create function to award coins on payment verification
CREATE OR REPLACE FUNCTION public.award_coins_on_payment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  plan_coins INTEGER;
BEGIN
  -- Only process if payment status changes to verified
  IF NEW.status = 'verified' AND (OLD.status IS NULL OR OLD.status != 'verified') THEN
    -- Get coins from the pricing plan
    SELECT coins INTO plan_coins
    FROM pricing_plans
    WHERE id = NEW.plan_id;
    
    -- Award coins to user
    IF plan_coins > 0 THEN
      UPDATE profiles
      SET coins = coins + plan_coins
      WHERE id = NEW.user_id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for awarding coins
DROP TRIGGER IF EXISTS award_coins_on_payment_verified ON public.payment_transactions;
CREATE TRIGGER award_coins_on_payment_verified
  AFTER INSERT OR UPDATE ON public.payment_transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.award_coins_on_payment();