import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { Loader2, CreditCard, DollarSign, Building2, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';

interface PaymentSetting {
  id: string;
  payment_method: 'stripe' | 'paypal' | 'offline';
  is_active: boolean;
  config: Record<string, string>;
}

export default function AdminPayments() {
  const queryClient = useQueryClient();
  const [stripeConfig, setStripeConfig] = useState({ publishable_key: '', secret_key: '' });
  const [paypalConfig, setPaypalConfig] = useState({ client_id: '', secret: '' });
  const [offlineConfig, setOfflineConfig] = useState({
    bank_name: '',
    account_number: '',
    account_holder: '',
    swift_code: '',
    instructions: ''
  });

  const { data: settings, isLoading } = useQuery({
    queryKey: ['payment-settings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('payment_settings')
        .select('*')
        .order('payment_method');
      
      if (error) throw error;
      
      // Populate state with existing configs
      const stripe = data.find(s => s.payment_method === 'stripe');
      const paypal = data.find(s => s.payment_method === 'paypal');
      const offline = data.find(s => s.payment_method === 'offline');
      
      if (stripe) setStripeConfig(stripe.config as any);
      if (paypal) setPaypalConfig(paypal.config as any);
      if (offline) setOfflineConfig(offline.config as any);
      
      return data as PaymentSetting[];
    }
  });

  const updateSettingMutation = useMutation({
    mutationFn: async ({ method, is_active, config }: { method: 'stripe' | 'paypal' | 'offline'; is_active?: boolean; config?: any }) => {
      const updates: any = {};
      if (is_active !== undefined) updates.is_active = is_active;
      if (config) updates.config = config;

      const { error } = await supabase
        .from('payment_settings')
        .update(updates)
        .eq('payment_method', method);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payment-settings'] });
      queryClient.invalidateQueries({ queryKey: ['active-payment-settings'] });
      toast.success('Payment settings updated successfully');
    },
    onError: (error: any) => {
      toast.error(`Failed to update settings: ${error.message}`);
    }
  });

  const handleToggleActive = (method: 'stripe' | 'paypal' | 'offline', currentActive: boolean) => {
    updateSettingMutation.mutate({ method, is_active: !currentActive });
  };

  const handleSaveStripe = () => {
    updateSettingMutation.mutate({ method: 'stripe', config: stripeConfig });
  };

  const handleSavePaypal = () => {
    updateSettingMutation.mutate({ method: 'paypal', config: paypalConfig });
  };

  const handleSaveOffline = () => {
    updateSettingMutation.mutate({ method: 'offline', config: offlineConfig });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  const stripeSetting = settings?.find(s => s.payment_method === 'stripe');
  const paypalSetting = settings?.find(s => s.payment_method === 'paypal');
  const offlineSetting = settings?.find(s => s.payment_method === 'offline');

  return (
    <div className="container mx-auto p-8 space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">Payment Settings</h1>
          <p className="text-muted-foreground mt-2">Configure payment methods and view pending payments</p>
        </div>
        <Button asChild size="lg" className="shadow-lg">
          <Link to="/admin/payments/pending">
            View Pending Payments
          </Link>
        </Button>
      </div>

      <Tabs defaultValue="stripe" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3 h-14 p-1">
          <TabsTrigger value="stripe" className="text-base">
            <CreditCard className="h-4 w-4 mr-2" />
            Stripe
          </TabsTrigger>
          <TabsTrigger value="paypal" className="text-base">
            <DollarSign className="h-4 w-4 mr-2" />
            PayPal
          </TabsTrigger>
          <TabsTrigger value="offline" className="text-base">
            <Building2 className="h-4 w-4 mr-2" />
            Pay Offline
          </TabsTrigger>
        </TabsList>

        <TabsContent value="stripe">
          <Card className="border-2 shadow-xl">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-lg bg-primary/10">
                    <CreditCard className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-2xl">Stripe Configuration</CardTitle>
                    <CardDescription className="text-base">Configure your Stripe payment gateway</CardDescription>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  {stripeSetting?.is_active && (
                    <Badge variant="default" className="px-3 py-1">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Active
                    </Badge>
                  )}
                  <Switch
                    id="stripe-active"
                    checked={stripeSetting?.is_active}
                    onCheckedChange={() => handleToggleActive('stripe', stripeSetting?.is_active || false)}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
              <div className="space-y-3">
                <Label htmlFor="stripe-publishable" className="text-base font-medium">Publishable Key</Label>
                <Input
                  id="stripe-publishable"
                  type="text"
                  placeholder="pk_test_..."
                  value={stripeConfig.publishable_key}
                  onChange={(e) => setStripeConfig({ ...stripeConfig, publishable_key: e.target.value })}
                  className="h-12 text-base"
                />
              </div>
              <div className="space-y-3">
                <Label htmlFor="stripe-secret" className="text-base font-medium">Secret Key</Label>
                <Input
                  id="stripe-secret"
                  type="password"
                  placeholder="sk_test_..."
                  value={stripeConfig.secret_key}
                  onChange={(e) => setStripeConfig({ ...stripeConfig, secret_key: e.target.value })}
                  className="h-12 text-base"
                />
              </div>
              <Button onClick={handleSaveStripe} disabled={updateSettingMutation.isPending} size="lg" className="w-full shadow-md">
                {updateSettingMutation.isPending ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <CheckCircle2 className="h-5 w-5 mr-2" />}
                Save Stripe Settings
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="paypal">
          <Card className="border-2 shadow-xl">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-lg bg-primary/10">
                    <DollarSign className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-2xl">PayPal Configuration</CardTitle>
                    <CardDescription className="text-base">Configure your PayPal payment gateway</CardDescription>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  {paypalSetting?.is_active && (
                    <Badge variant="default" className="px-3 py-1">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Active
                    </Badge>
                  )}
                  <Switch
                    id="paypal-active"
                    checked={paypalSetting?.is_active}
                    onCheckedChange={() => handleToggleActive('paypal', paypalSetting?.is_active || false)}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
              <div className="space-y-3">
                <Label htmlFor="paypal-client" className="text-base font-medium">Client ID</Label>
                <Input
                  id="paypal-client"
                  type="text"
                  placeholder="Your PayPal Client ID"
                  value={paypalConfig.client_id}
                  onChange={(e) => setPaypalConfig({ ...paypalConfig, client_id: e.target.value })}
                  className="h-12 text-base"
                />
              </div>
              <div className="space-y-3">
                <Label htmlFor="paypal-secret" className="text-base font-medium">Secret</Label>
                <Input
                  id="paypal-secret"
                  type="password"
                  placeholder="Your PayPal Secret"
                  value={paypalConfig.secret}
                  onChange={(e) => setPaypalConfig({ ...paypalConfig, secret: e.target.value })}
                  className="h-12 text-base"
                />
              </div>
              <Button onClick={handleSavePaypal} disabled={updateSettingMutation.isPending} size="lg" className="w-full shadow-md">
                {updateSettingMutation.isPending ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <CheckCircle2 className="h-5 w-5 mr-2" />}
                Save PayPal Settings
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="offline">
          <Card className="border-2 shadow-xl">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-lg bg-primary/10">
                    <Building2 className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-2xl">Offline Payment Configuration</CardTitle>
                    <CardDescription className="text-base">Configure bank account details for manual payments</CardDescription>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  {offlineSetting?.is_active && (
                    <Badge variant="default" className="px-3 py-1">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Active
                    </Badge>
                  )}
                  <Switch
                    id="offline-active"
                    checked={offlineSetting?.is_active}
                    onCheckedChange={() => handleToggleActive('offline', offlineSetting?.is_active || false)}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-3">
                  <Label htmlFor="bank-name" className="text-base font-medium">Bank Name</Label>
                  <Input
                    id="bank-name"
                    type="text"
                    placeholder="Your Bank Name"
                    value={offlineConfig.bank_name}
                    onChange={(e) => setOfflineConfig({ ...offlineConfig, bank_name: e.target.value })}
                    className="h-12 text-base"
                  />
                </div>
                <div className="space-y-3">
                  <Label htmlFor="account-holder" className="text-base font-medium">Account Holder Name</Label>
                  <Input
                    id="account-holder"
                    type="text"
                    placeholder="John Doe"
                    value={offlineConfig.account_holder}
                    onChange={(e) => setOfflineConfig({ ...offlineConfig, account_holder: e.target.value })}
                    className="h-12 text-base"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-3">
                  <Label htmlFor="account-number" className="text-base font-medium">Account Number</Label>
                  <Input
                    id="account-number"
                    type="text"
                    placeholder="1234567890"
                    value={offlineConfig.account_number}
                    onChange={(e) => setOfflineConfig({ ...offlineConfig, account_number: e.target.value })}
                    className="h-12 text-base"
                  />
                </div>
                <div className="space-y-3">
                  <Label htmlFor="swift-code" className="text-base font-medium">SWIFT/BIC Code</Label>
                  <Input
                    id="swift-code"
                    type="text"
                    placeholder="ABCDUS33XXX"
                    value={offlineConfig.swift_code}
                    onChange={(e) => setOfflineConfig({ ...offlineConfig, swift_code: e.target.value })}
                    className="h-12 text-base"
                  />
                </div>
              </div>
              <div className="space-y-3">
                <Label htmlFor="instructions" className="text-base font-medium">Payment Instructions</Label>
                <Textarea
                  id="instructions"
                  placeholder="Additional instructions for customers making offline payments..."
                  value={offlineConfig.instructions}
                  onChange={(e) => setOfflineConfig({ ...offlineConfig, instructions: e.target.value })}
                  rows={5}
                  className="text-base"
                />
              </div>
              <Button onClick={handleSaveOffline} disabled={updateSettingMutation.isPending} size="lg" className="w-full shadow-md">
                {updateSettingMutation.isPending ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <CheckCircle2 className="h-5 w-5 mr-2" />}
                Save Offline Settings
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
