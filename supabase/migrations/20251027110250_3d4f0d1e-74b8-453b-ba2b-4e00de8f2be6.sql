-- Add coins column to profiles table
ALTER TABLE public.profiles 
ADD COLUMN coins INTEGER NOT NULL DEFAULT 10;

-- Add coins_updated_at column to track changes
ALTER TABLE public.profiles 
ADD COLUMN coins_updated_at TIMESTAMP WITH TIME ZONE DEFAULT now();

-- Create function to update coins_updated_at
CREATE OR REPLACE FUNCTION public.update_coins_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.coins IS DISTINCT FROM OLD.coins THEN
    NEW.coins_updated_at = now();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger for coins updates
CREATE TRIGGER update_profiles_coins_timestamp
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.update_coins_timestamp();

-- Create function to deduct coins (will be used by edge functions)
CREATE OR REPLACE FUNCTION public.deduct_coins(
  user_id_param UUID,
  amount INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_coins INTEGER;
BEGIN
  -- Get current coins
  SELECT coins INTO current_coins
  FROM public.profiles
  WHERE id = user_id_param;
  
  -- Check if user has enough coins
  IF current_coins >= amount THEN
    -- Deduct coins
    UPDATE public.profiles
    SET coins = coins - amount
    WHERE id = user_id_param;
    RETURN TRUE;
  ELSE
    RETURN FALSE;
  END IF;
END;
$$;

-- Create function to add coins (for admin or rewards)
CREATE OR REPLACE FUNCTION public.add_coins(
  user_id_param UUID,
  amount INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET coins = coins + amount
  WHERE id = user_id_param;
  RETURN TRUE;
END;
$$;