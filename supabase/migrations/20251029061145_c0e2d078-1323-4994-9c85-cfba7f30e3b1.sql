-- Add supports_long_video column to pricing_plans table
ALTER TABLE public.pricing_plans 
ADD COLUMN supports_long_video boolean NOT NULL DEFAULT false;

-- Add plan_id to profiles to track purchased plan
ALTER TABLE public.profiles 
ADD COLUMN plan_id uuid REFERENCES public.pricing_plans(id);

-- Update admin function to update user's plan with plan_id
CREATE OR REPLACE FUNCTION public.admin_update_user_plan_id(target_user_id uuid, new_plan_id uuid)
RETURNS boolean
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
  SET plan_id = new_plan_id
  WHERE id = target_user_id;
  
  RETURN TRUE;
END;
$$;