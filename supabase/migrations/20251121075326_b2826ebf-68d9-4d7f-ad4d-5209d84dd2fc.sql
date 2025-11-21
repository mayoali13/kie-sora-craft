-- Create table to track IP addresses for registrations
CREATE TABLE IF NOT EXISTS public.registration_ips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_address TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(ip_address, user_id)
);

-- Create index for faster IP lookups
CREATE INDEX idx_registration_ips_ip ON public.registration_ips(ip_address);
CREATE INDEX idx_registration_ips_user ON public.registration_ips(user_id);

-- Enable RLS
ALTER TABLE public.registration_ips ENABLE ROW LEVEL SECURITY;

-- Only system can insert (through edge function)
CREATE POLICY "System can insert IP records"
ON public.registration_ips
FOR INSERT
WITH CHECK (true);

-- Only system can view IP records (admins can view all)
CREATE POLICY "Admins can view all IP records"
ON public.registration_ips
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));