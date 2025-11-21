-- Add device fingerprint column to registration_ips table
ALTER TABLE public.registration_ips
ADD COLUMN device_fingerprint text;

-- Create index for faster device fingerprint lookups
CREATE INDEX idx_registration_ips_device_fingerprint ON public.registration_ips(device_fingerprint);