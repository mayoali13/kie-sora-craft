-- Update default coins for new users to 2
ALTER TABLE public.profiles 
ALTER COLUMN coins SET DEFAULT 2;

-- Add database functions for admin to manage user coins and plans
CREATE OR REPLACE FUNCTION public.admin_update_user_coins(
  target_user_id UUID,
  new_coins INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only allow admins to update coins
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN FALSE;
  END IF;
  
  UPDATE public.profiles
  SET coins = new_coins
  WHERE id = target_user_id;
  
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_user_plan(
  target_user_id UUID,
  new_plan TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only allow admins to update plans
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN FALSE;
  END IF;
  
  UPDATE public.profiles
  SET plan = new_plan
  WHERE id = target_user_id;
  
  RETURN TRUE;
END;
$$;