import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Loader2, ExternalLink } from 'lucide-react';
import { format } from 'date-fns';

interface Transaction {
  id: string;
  user_id: string;
  plan_id: string;
  payment_method: 'stripe' | 'paypal' | 'offline';
  amount: number;
  currency: string;
  status: 'pending' | 'completed' | 'failed';
  transaction_id: string | null;
  receipt_url: string | null;
  created_at: string;
  verified_at: string | null;
  user_email?: string;
  plan_name?: string;
}

export default function AdminTransactions() {
  const { data: transactions, isLoading } = useQuery({
    queryKey: ['all-transactions'],
    queryFn: async () => {
      const { data: txData, error: txError } = await supabase
        .from('payment_transactions')
        .select('*')
        .order('created_at', { ascending: false });

      if (txError) throw txError;

      const userIds = [...new Set(txData.map(t => t.user_id))];
      const planIds = [...new Set(txData.map(t => t.plan_id))];

      const [{ data: users }, { data: plans }] = await Promise.all([
        supabase.from('profiles').select('id, email').in('id', userIds),
        supabase.from('pricing_plans').select('id, name').in('id', planIds),
      ]);

      const userMap = new Map(users?.map(u => [u.id, u.email]) || []);
      const planMap = new Map(plans?.map(p => [p.id, p.name]) || []);

      return txData.map(tx => ({
        ...tx,
        user_email: userMap.get(tx.user_id),
        plan_name: planMap.get(tx.plan_id),
      })) as Transaction[];
    },
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, 'default' | 'secondary' | 'destructive'> = {
      pending: 'secondary',
      completed: 'default',
      failed: 'destructive',
    };
    return <Badge variant={variants[status] || 'default'}>{status}</Badge>;
  };

  const getMethodBadge = (method: string) => {
    const colors: Record<string, string> = {
      stripe: 'bg-purple-100 text-purple-800',
      paypal: 'bg-blue-100 text-blue-800',
      offline: 'bg-gray-100 text-gray-800',
    };
    return (
      <Badge className={colors[method] || ''} variant="outline">
        {method}
      </Badge>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">All Transactions</h1>
        <p className="text-muted-foreground">View all payment transactions across all methods</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
          <CardDescription>Complete list of all payment transactions</CardDescription>
        </CardHeader>
        <CardContent>
          {transactions && transactions.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Transaction ID</TableHead>
                    <TableHead>Receipt</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.map((tx) => (
                    <TableRow key={tx.id}>
                      <TableCell className="font-mono text-sm">
                        {format(new Date(tx.created_at), 'MMM dd, yyyy HH:mm')}
                      </TableCell>
                      <TableCell>{tx.user_email || tx.user_id.substring(0, 8)}</TableCell>
                      <TableCell>{tx.plan_name || 'Unknown'}</TableCell>
                      <TableCell className="font-semibold">
                        {tx.amount} {tx.currency}
                      </TableCell>
                      <TableCell>{getMethodBadge(tx.payment_method)}</TableCell>
                      <TableCell>{getStatusBadge(tx.status)}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {tx.transaction_id ? (
                          tx.transaction_id.length > 20 ? 
                            `${tx.transaction_id.substring(0, 20)}...` : 
                            tx.transaction_id
                        ) : '-'}
                      </TableCell>
                      <TableCell>
                        {tx.receipt_url ? (
                          <a
                            href={tx.receipt_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-primary hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            View
                          </a>
                        ) : (
                          '-'
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <p className="text-center text-muted-foreground py-8">No transactions found</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
