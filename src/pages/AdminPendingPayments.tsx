import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle, XCircle, ExternalLink, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface PaymentTransaction {
  id: string;
  user_id: string;
  plan_id: string;
  payment_method: 'stripe' | 'paypal' | 'offline';
  amount: number;
  currency: string;
  status: 'pending' | 'verified' | 'rejected';
  receipt_url: string | null;
  transaction_id: string | null;
  created_at: string;
  user_email?: string;
  plan_name?: string;
}

export default function AdminPendingPayments() {
  const queryClient = useQueryClient();
  const [selectedTransaction, setSelectedTransaction] = useState<PaymentTransaction | null>(null);
  const [actionType, setActionType] = useState<'verify' | 'reject' | null>(null);

  const { data: transactions, isLoading } = useQuery({
    queryKey: ['pending-payments'],
    queryFn: async () => {
      // First get all transactions
      const { data: txData, error: txError } = await supabase
        .from('payment_transactions')
        .select('*')
        .order('created_at', { ascending: false });

      if (txError) throw txError;

      // Then get user emails and plan names separately
      const userIds = [...new Set(txData.map(tx => tx.user_id))];
      const planIds = [...new Set(txData.map(tx => tx.plan_id))];

      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, email')
        .in('id', userIds);

      const { data: plans } = await supabase
        .from('pricing_plans')
        .select('id, name')
        .in('id', planIds);

      // Combine the data
      const enrichedTransactions = txData.map(tx => ({
        ...tx,
        user_email: profiles?.find(p => p.id === tx.user_id)?.email || 'Unknown',
        plan_name: plans?.find(p => p.id === tx.plan_id)?.name || 'Unknown Plan'
      }));

      return enrichedTransactions as PaymentTransaction[];
    }
  });

  const updateTransactionMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'verified' | 'rejected' }) => {
      const updates: any = {
        status,
        verified_by: (await supabase.auth.getUser()).data.user?.id,
        verified_at: new Date().toISOString()
      };

      const { error } = await supabase
        .from('payment_transactions')
        .update(updates)
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pending-payments'] });
      toast.success(`Payment ${actionType === 'verify' ? 'verified' : 'rejected'} successfully`);
      setSelectedTransaction(null);
      setActionType(null);
    },
    onError: (error: any) => {
      toast.error(`Failed to update payment: ${error.message}`);
    }
  });

  const handleAction = (transaction: PaymentTransaction, action: 'verify' | 'reject') => {
    setSelectedTransaction(transaction);
    setActionType(action);
  };

  const confirmAction = () => {
    if (selectedTransaction && actionType) {
      updateTransactionMutation.mutate({
        id: selectedTransaction.id,
        status: actionType === 'verify' ? 'verified' : 'rejected'
      });
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, 'default' | 'secondary' | 'destructive'> = {
      pending: 'secondary',
      verified: 'default',
      rejected: 'destructive'
    };
    return <Badge variant={variants[status] || 'default'}>{status}</Badge>;
  };

  const viewReceipt = async (receiptUrl: string) => {
    const { data } = await supabase.storage
      .from('payment-receipts')
      .createSignedUrl(receiptUrl, 3600);

    if (data?.signedUrl) {
      window.open(data.signedUrl, '_blank');
    } else {
      toast.error('Failed to load receipt');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-4">
        <Button asChild variant="ghost" size="icon">
          <Link to="/admin/payments">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold">Pending Payments</h1>
          <p className="text-muted-foreground">Review and verify customer payments</p>
        </div>
      </div>

      <div className="grid gap-4">
        {transactions?.length === 0 ? (
          <Card>
            <CardContent className="flex items-center justify-center py-12">
              <p className="text-muted-foreground">No payment transactions found</p>
            </CardContent>
          </Card>
        ) : (
          transactions?.map((transaction) => (
            <Card key={transaction.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">
                      {transaction.plan_name} - ${transaction.amount}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                      Customer: {transaction.user_email}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Date: {format(new Date(transaction.created_at), 'PPp')}
                    </p>
                  </div>
                  {getStatusBadge(transaction.status)}
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Payment Method:</span>
                      <p className="font-medium capitalize">{transaction.payment_method}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Transaction ID:</span>
                      <p className="font-medium">{transaction.transaction_id || 'N/A'}</p>
                    </div>
                  </div>

                  {transaction.receipt_url && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => viewReceipt(transaction.receipt_url!)}
                    >
                      <ExternalLink className="h-4 w-4 mr-2" />
                      View Receipt
                    </Button>
                  )}

                  {transaction.status === 'pending' && (
                    <div className="flex gap-2">
                      <Button
                        onClick={() => handleAction(transaction, 'verify')}
                        className="flex-1"
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Verify Payment
                      </Button>
                      <Button
                        onClick={() => handleAction(transaction, 'reject')}
                        variant="destructive"
                        className="flex-1"
                      >
                        <XCircle className="h-4 w-4 mr-2" />
                        Reject Payment
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <AlertDialog open={!!selectedTransaction} onOpenChange={() => setSelectedTransaction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {actionType === 'verify' ? 'Verify Payment' : 'Reject Payment'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to {actionType} this payment of ${selectedTransaction?.amount}{' '}
              from {selectedTransaction?.user_email}?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmAction}
              disabled={updateTransactionMutation.isPending}
            >
              {updateTransactionMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                'Confirm'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
