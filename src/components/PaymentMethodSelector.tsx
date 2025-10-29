import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { toast } from 'sonner';
import { Loader2, CreditCard, Upload } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

interface PaymentMethodSelectorProps {
  planId: string;
  planName: string;
  amount: number;
  onSuccess?: () => void;
}

interface PaymentSetting {
  payment_method: 'stripe' | 'paypal' | 'offline';
  is_active: boolean;
  config: Record<string, string>;
}

export function PaymentMethodSelector({ planId, planName, amount, onSuccess }: PaymentMethodSelectorProps) {
  const { user } = useAuth();
  const [selectedMethod, setSelectedMethod] = useState<'stripe' | 'paypal' | 'offline'>('stripe');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const { data: paymentSettings, isLoading } = useQuery({
    queryKey: ['active-payment-settings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('payment_settings')
        .select('*')
        .eq('is_active', true);

      if (error) throw error;
      return data as PaymentSetting[];
    },
    staleTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: true
  });

  const processPaymentMutation = useMutation({
    mutationFn: async ({ receiptUrl }: { receiptUrl?: string }) => {
      if (!user) throw new Error('User not authenticated');

      // Handle Stripe checkout
      if (selectedMethod === 'stripe') {
        const { data, error } = await supabase.functions.invoke('create-stripe-checkout', {
          body: {
            planId,
            planName,
            amount,
            currency: 'USD',
            userId: user.id,
          },
        });

        if (error) throw error;
        if (data?.url) {
          window.location.href = data.url;
        }
        return data;
      }

      // Handle PayPal checkout
      if (selectedMethod === 'paypal') {
        const { data, error } = await supabase.functions.invoke('create-paypal-order', {
          body: {
            planId,
            planName,
            amount,
            currency: 'USD',
            userId: user.id,
          },
        });

        if (error) throw error;
        if (data?.url) {
          window.location.href = data.url;
        }
        return data;
      }

      // Handle offline payment
      const { data, error } = await supabase
        .from('payment_transactions')
        .insert({
          user_id: user.id,
          plan_id: planId,
          payment_method: selectedMethod,
          amount,
          currency: 'USD',
          status: 'pending',
          receipt_url: receiptUrl || null,
          transaction_id: `${selectedMethod}-${Date.now()}`
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      if (selectedMethod === 'offline') {
        toast.success('Payment submitted successfully! Awaiting verification.');
        onSuccess?.();
      }
    },
    onError: (error: any) => {
      toast.error(`Payment failed: ${error.message}`);
    }
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setReceiptFile(e.target.files[0]);
    }
  };

  const uploadReceipt = async () => {
    if (!receiptFile || !user) return null;

    setUploading(true);
    try {
      const fileExt = receiptFile.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('payment-receipts')
        .upload(fileName, receiptFile);

      if (uploadError) throw uploadError;

      return fileName;
    } catch (error: any) {
      toast.error(`Upload failed: ${error.message}`);
      return null;
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    if (selectedMethod === 'offline' && !receiptFile) {
      toast.error('Please upload a payment receipt');
      return;
    }

    let receiptUrl: string | undefined;
    if (selectedMethod === 'offline' && receiptFile) {
      receiptUrl = (await uploadReceipt()) || undefined;
      if (!receiptUrl) return;
    }

    processPaymentMutation.mutate({ receiptUrl });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  const activeSettings = paymentSettings || [];
  const offlineSetting = activeSettings.find(s => s.payment_method === 'offline');

  return (
    <Card>
      <CardHeader>
        <CardTitle>Select Payment Method</CardTitle>
        <CardDescription>Choose how you'd like to pay for {planName}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="text-2xl font-bold">
          Total: ${amount.toFixed(2)} USD
        </div>

        <RadioGroup value={selectedMethod} onValueChange={(v: any) => setSelectedMethod(v)}>
          {activeSettings.map((setting) => (
            <div key={setting.payment_method} className="flex items-center space-x-2">
              <RadioGroupItem value={setting.payment_method} id={setting.payment_method} />
              <Label htmlFor={setting.payment_method} className="capitalize cursor-pointer">
                {setting.payment_method === 'offline' ? 'Pay Offline (Bank Transfer)' : setting.payment_method}
              </Label>
            </div>
          ))}
        </RadioGroup>

        {selectedMethod === 'offline' && offlineSetting && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Bank Account Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div>
                <span className="font-semibold">Bank Name:</span> {offlineSetting.config.bank_name}
              </div>
              <div>
                <span className="font-semibold">Account Holder:</span> {offlineSetting.config.account_holder}
              </div>
              <div>
                <span className="font-semibold">Account Number:</span> {offlineSetting.config.account_number}
              </div>
              <div>
                <span className="font-semibold">SWIFT Code:</span> {offlineSetting.config.swift_code}
              </div>
              {offlineSetting.config.instructions && (
                <div className="mt-4 p-3 bg-muted rounded-md">
                  <p className="text-sm">{offlineSetting.config.instructions}</p>
                </div>
              )}

              <div className="mt-4 space-y-2">
                <Label htmlFor="receipt">Upload Payment Receipt</Label>
                <Input
                  id="receipt"
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileChange}
                  disabled={uploading}
                />
                {receiptFile && (
                  <p className="text-sm text-muted-foreground">
                    Selected: {receiptFile.name}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        <Button
          onClick={handleSubmit}
          disabled={processPaymentMutation.isPending || uploading || (selectedMethod === 'offline' && !receiptFile)}
          className="w-full"
        >
          {processPaymentMutation.isPending || uploading ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : (
            <CreditCard className="h-4 w-4 mr-2" />
          )}
          {selectedMethod === 'offline' ? 'Submit Payment' : 'Proceed to Payment'}
        </Button>

        {activeSettings.length === 0 && (
          <p className="text-center text-muted-foreground">
            No payment methods are currently available. Please contact support.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
