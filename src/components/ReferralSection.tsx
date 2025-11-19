import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Copy, Check, Users, DollarSign, Wallet, Clock, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";

export const ReferralSection = () => {
  const [copied, setCopied] = useState(false);
  const [withdrawDialogOpen, setWithdrawDialogOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'paypal' | 'bank'>('paypal');
  const [paymentDetails, setPaymentDetails] = useState('');
  const queryClient = useQueryClient();

  const { data: profile } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('profiles')
        .select('referral_code, referral_balance')
        .eq('id', user.id)
        .single();

      if (error) throw error;
      return data;
    },
  });

  const { data: referralStats } = useQuery({
    queryKey: ['referral-stats'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('referrals')
        .select('*')
        .eq('referrer_id', user.id);

      if (error) throw error;

      const totalCommission = data
        .filter(r => r.purchase_completed)
        .reduce((sum, r) => sum + (Number(r.commission_amount) || 0), 0);

      return {
        totalReferrals: data.length,
        completedPurchases: data.filter(r => r.purchase_completed).length,
        totalCommission: totalCommission.toFixed(2),
      };
    },
  });

  const { data: withdrawals } = useQuery({
    queryKey: ['withdrawals'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('withdrawals')
        .select('*')
        .order('requested_at', { ascending: false });

      if (error) throw error;
      return data;
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: async () => {
      const amount = parseFloat(withdrawAmount);
      if (isNaN(amount) || amount < 10) {
        throw new Error('Minimum withdrawal amount is $10.00');
      }

      const details: any = {};
      if (paymentMethod === 'paypal') {
        details.paypal_email = paymentDetails;
      } else {
        details.bank_info = paymentDetails;
      }

      const { data, error } = await supabase.rpc('request_withdrawal', {
        withdrawal_amount: amount,
        payment_method_param: paymentMethod,
        payment_details_param: details
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success('Withdrawal request submitted successfully!');
      setWithdrawDialogOpen(false);
      setWithdrawAmount('');
      setPaymentDetails('');
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['withdrawals'] });
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to request withdrawal');
    },
  });

  const referralLink = profile?.referral_code 
    ? `${window.location.origin}/auth?ref=${profile.referral_code}`
    : '';

  const copyReferralLink = async () => {
    if (!referralLink) return;

    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      toast.success('Referral link copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast.error('Failed to copy link');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="gap-1"><Clock className="h-3 w-3" />Pending</Badge>;
      case 'approved':
      case 'completed':
        return <Badge variant="default" className="gap-1 bg-green-500"><CheckCircle2 className="h-3 w-3" />Completed</Badge>;
      case 'rejected':
        return <Badge variant="destructive" className="gap-1"><XCircle className="h-3 w-3" />Rejected</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Your Referral Link
            </CardTitle>
            <CardDescription>
              Share this link to earn 30% commission when someone makes a purchase
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                value={referralLink}
                readOnly
                className="flex-1"
              />
              <Button
                onClick={copyReferralLink}
                size="icon"
                variant="outline"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-green-500" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              Referral Code: <span className="font-mono font-bold">{profile?.referral_code}</span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Earnings Dashboard
            </CardTitle>
            <CardDescription>
              Your referral earnings and statistics
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                <span className="text-sm text-muted-foreground">Total Referrals</span>
                <span className="text-2xl font-bold">{referralStats?.totalReferrals || 0}</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                <span className="text-sm text-muted-foreground">Completed Purchases</span>
                <span className="text-2xl font-bold">{referralStats?.completedPurchases || 0}</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-green-500/10 rounded-lg border border-green-500/20">
                <span className="text-sm font-medium">Lifetime Earnings</span>
                <span className="text-2xl font-bold text-green-600 dark:text-green-400">
                  ${referralStats?.totalCommission || '0.00'}
                </span>
              </div>
              <div className="flex justify-between items-center p-3 bg-primary/10 rounded-lg border border-primary/20">
                <span className="text-sm font-medium">Available Balance</span>
                <span className="text-2xl font-bold text-primary">
                  ${Number(profile?.referral_balance || 0).toFixed(2)}
                </span>
              </div>
              <Dialog open={withdrawDialogOpen} onOpenChange={setWithdrawDialogOpen}>
                <DialogTrigger asChild>
                  <Button 
                    className="w-full" 
                    disabled={!profile?.referral_balance || profile.referral_balance < 10}
                  >
                    <Wallet className="h-4 w-4 mr-2" />
                    Request Withdrawal
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Withdraw Earnings</DialogTitle>
                    <DialogDescription>
                      Request a withdrawal from your referral earnings. Minimum withdrawal: $10.00
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>Available Balance</Label>
                      <div className="text-2xl font-bold text-primary">
                        ${Number(profile?.referral_balance || 0).toFixed(2)}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="amount">Withdrawal Amount ($)</Label>
                      <Input
                        id="amount"
                        type="number"
                        min="10"
                        step="0.01"
                        placeholder="10.00"
                        value={withdrawAmount}
                        onChange={(e) => setWithdrawAmount(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Payment Method</Label>
                      <Select value={paymentMethod} onValueChange={(v: any) => setPaymentMethod(v)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="paypal">PayPal</SelectItem>
                          <SelectItem value="bank">Bank Transfer</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="details">
                        {paymentMethod === 'paypal' ? 'PayPal Email' : 'Bank Account Details'}
                      </Label>
                      <Input
                        id="details"
                        placeholder={paymentMethod === 'paypal' ? 'your@email.com' : 'Account number, routing number, etc.'}
                        value={paymentDetails}
                        onChange={(e) => setPaymentDetails(e.target.value)}
                      />
                    </div>
                    <Button 
                      className="w-full" 
                      onClick={() => withdrawMutation.mutate()}
                      disabled={withdrawMutation.isPending}
                    >
                      {withdrawMutation.isPending ? 'Processing...' : 'Submit Request'}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Withdrawal History */}
      {withdrawals && withdrawals.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Withdrawal History</CardTitle>
            <CardDescription>Track your withdrawal requests</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {withdrawals.map((withdrawal) => (
                <div key={withdrawal.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">${Number(withdrawal.amount).toFixed(2)}</span>
                      {getStatusBadge(withdrawal.status)}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {new Date(withdrawal.requested_at).toLocaleDateString()} • {withdrawal.payment_method}
                    </p>
                    {withdrawal.notes && (
                      <p className="text-xs text-muted-foreground">{withdrawal.notes}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
