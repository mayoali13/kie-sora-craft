-- Add status field to profiles table for banning users
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active' CHECK (status IN ('active', 'banned'));

-- Create index for faster status lookups
CREATE INDEX IF NOT EXISTS idx_profiles_status ON public.profiles(status);

-- Add function for admin to ban/unban users
CREATE OR REPLACE FUNCTION public.admin_update_user_status(
  target_user_id UUID,
  new_status TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only allow admins to update status
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN FALSE;
  END IF;
  
  -- Validate status
  IF new_status NOT IN ('active', 'banned') THEN
    RETURN FALSE;
  END IF;
  
  UPDATE public.profiles
  SET status = new_status
  WHERE id = target_user_id;
  
  RETURN TRUE;
END;
$$;

-- Add function for admin to delete users
CREATE OR REPLACE FUNCTION public.admin_delete_user(
  target_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only allow admins to delete users
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN FALSE;
  END IF;
  
  -- Prevent admin from deleting themselves
  IF target_user_id = auth.uid() THEN
    RETURN FALSE;
  END IF;
  
  -- Delete user profile (cascading will handle related records)
  DELETE FROM public.profiles WHERE id = target_user_id;
  
  -- Delete from auth.users (requires service role, handled by trigger)
  DELETE FROM auth.users WHERE id = target_user_id;
  
  RETURN TRUE;
END;
$$;

-- Add function for admin to update user email
CREATE OR REPLACE FUNCTION public.admin_update_user_email(
  target_user_id UUID,
  new_email TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only allow admins to update email
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN FALSE;
  END IF;
  
  -- Validate email format (basic check)
  IF new_email !~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$' THEN
    RETURN FALSE;
  END IF;
  
  UPDATE public.profiles
  SET email = new_email
  WHERE id = target_user_id;
  
  RETURN TRUE;
END;
$$;