-- Create payment_methods enum
CREATE TYPE public.payment_method AS ENUM ('stripe', 'paypal', 'offline');

-- Create payment_status enum
CREATE TYPE public.payment_status AS ENUM ('pending', 'verified', 'rejected');

-- Create payment_settings table
CREATE TABLE public.payment_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_method public.payment_method NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT false,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create payment_transactions table
CREATE TABLE public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.pricing_plans(id) ON DELETE CASCADE,
  payment_method public.payment_method NOT NULL,
  amount NUMERIC NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status public.payment_status NOT NULL DEFAULT 'pending',
  receipt_url TEXT,
  transaction_id TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  verified_by UUID REFERENCES auth.users(id),
  verified_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for payment_settings
CREATE POLICY "Anyone can view active payment settings"
  ON public.payment_settings
  FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admins can view all payment settings"
  ON public.payment_settings
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert payment settings"
  ON public.payment_settings
  FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update payment settings"
  ON public.payment_settings
  FOR UPDATE
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete payment settings"
  ON public.payment_settings
  FOR DELETE
  USING (has_role(auth.uid(), 'admin'));

-- RLS Policies for payment_transactions
CREATE POLICY "Users can view their own transactions"
  ON public.payment_transactions
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all transactions"
  ON public.payment_transactions
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can create their own transactions"
  ON public.payment_transactions
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can update transactions"
  ON public.payment_transactions
  FOR UPDATE
  USING (has_role(auth.uid(), 'admin'));

-- Create storage bucket for payment receipts
INSERT INTO storage.buckets (id, name, public)
VALUES ('payment-receipts', 'payment-receipts', false);

-- Storage policies for payment receipts
CREATE POLICY "Users can upload their own receipts"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'payment-receipts' 
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can view their own receipts"
  ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'payment-receipts'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Admins can view all receipts"
  ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'payment-receipts'
    AND has_role(auth.uid(), 'admin')
  );

-- Insert default payment settings
INSERT INTO public.payment_settings (payment_method, is_active, config)
VALUES 
  ('stripe', false, '{"publishable_key": "", "secret_key": ""}'::jsonb),
  ('paypal', false, '{"client_id": "", "secret": ""}'::jsonb),
  ('offline', false, '{"bank_name": "", "account_number": "", "account_holder": "", "swift_code": "", "instructions": ""}'::jsonb);

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_payment_settings_updated_at
  BEFORE UPDATE ON public.payment_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_payment_transactions_updated_at
  BEFORE UPDATE ON public.payment_transactions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();