import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { AdminSidebar } from '@/components/AdminSidebar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Wallet, Clock, CheckCircle2, XCircle, Eye } from 'lucide-react';
import { toast } from 'sonner';

interface Withdrawal {
  id: string;
  user_id: string;
  amount: number;
  status: string;
  payment_method: string;
  payment_details: any;
  requested_at: string;
  processed_at: string | null;
  notes: string | null;
  profiles: {
    email: string;
  };
}

export default function AdminWithdrawals() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<Withdrawal | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);

  const { data: withdrawals, isLoading } = useQuery({
    queryKey: ['admin-withdrawals'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('withdrawals')
        .select(`
          *,
          profiles!withdrawals_user_id_fkey(email)
        `)
        .order('requested_at', { ascending: false });

      if (error) throw error;
      return data as Withdrawal[];
    },
  });

  const processWithdrawalMutation = useMutation({
    mutationFn: async ({ withdrawalId, status }: { withdrawalId: string; status: string }) => {
      const { data, error } = await supabase.rpc('admin_process_withdrawal', {
        withdrawal_id_param: withdrawalId,
        new_status: status,
        admin_notes: adminNotes || null
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success('Withdrawal processed successfully');
      setSelectedWithdrawal(null);
      setAdminNotes('');
      setDetailsDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ['admin-withdrawals'] });
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to process withdrawal');
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="gap-1"><Clock className="h-3 w-3" />Pending</Badge>;
      case 'approved':
        return <Badge className="gap-1 bg-blue-500"><CheckCircle2 className="h-3 w-3" />Approved</Badge>;
      case 'completed':
        return <Badge variant="default" className="gap-1 bg-green-500"><CheckCircle2 className="h-3 w-3" />Completed</Badge>;
      case 'rejected':
        return <Badge variant="destructive" className="gap-1"><XCircle className="h-3 w-3" />Rejected</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const stats = {
    pending: withdrawals?.filter(w => w.status === 'pending').length || 0,
    totalAmount: withdrawals?.filter(w => w.status === 'pending').reduce((sum, w) => sum + Number(w.amount), 0) || 0,
    completed: withdrawals?.filter(w => w.status === 'completed').length || 0,
  };

  return (
    <div className="flex h-screen overflow-hidden bg-gradient-to-b from-background to-muted/20">
      <AdminSidebar />
      
      <main className="flex-1 overflow-y-auto">
        <div className="container mx-auto p-6 space-y-6">
          <div>
            <h1 className="text-3xl font-bold mb-2">Withdrawal Management</h1>
            <p className="text-muted-foreground">Review and process withdrawal requests</p>
          </div>

          {/* Stats Cards */}
          <div className="grid gap-6 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-muted-foreground">Pending Requests</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats.pending}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-muted-foreground">Pending Amount</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-orange-500">${stats.totalAmount.toFixed(2)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-muted-foreground">Completed</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-green-500">{stats.completed}</div>
              </CardContent>
            </Card>
          </div>

          {/* Withdrawals List */}
          <Card>
            <CardHeader>
              <CardTitle>All Withdrawal Requests</CardTitle>
              <CardDescription>Click on a withdrawal to view details and take action</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8 text-muted-foreground">Loading...</div>
              ) : !withdrawals || withdrawals.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">No withdrawal requests yet</div>
              ) : (
                <div className="space-y-3">
                  {withdrawals.map((withdrawal) => (
                    <div
                      key={withdrawal.id}
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                    >
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-3">
                          <Wallet className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">${Number(withdrawal.amount).toFixed(2)}</span>
                          {getStatusBadge(withdrawal.status)}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {withdrawal.profiles.email} • {new Date(withdrawal.requested_at).toLocaleDateString()}
                        </p>
                        <p className="text-xs text-muted-foreground capitalize">
                          Method: {withdrawal.payment_method}
                        </p>
                      </div>
                      <Dialog 
                        open={detailsDialogOpen && selectedWithdrawal?.id === withdrawal.id}
                        onOpenChange={(open) => {
                          setDetailsDialogOpen(open);
                          if (!open) {
                            setSelectedWithdrawal(null);
                            setAdminNotes('');
                          }
                        }}
                      >
                        <DialogTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedWithdrawal(withdrawal);
                              setDetailsDialogOpen(true);
                            }}
                          >
                            <Eye className="h-4 w-4 mr-2" />
                            View Details
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Withdrawal Details</DialogTitle>
                            <DialogDescription>
                              Review and process this withdrawal request
                            </DialogDescription>
                          </DialogHeader>
                          {selectedWithdrawal && (
                            <div className="space-y-4 py-4">
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <Label className="text-muted-foreground">User</Label>
                                  <p className="font-medium">{selectedWithdrawal.profiles.email}</p>
                                </div>
                                <div>
                                  <Label className="text-muted-foreground">Amount</Label>
                                  <p className="font-medium text-lg">${Number(selectedWithdrawal.amount).toFixed(2)}</p>
                                </div>
                                <div>
                                  <Label className="text-muted-foreground">Payment Method</Label>
                                  <p className="font-medium capitalize">{selectedWithdrawal.payment_method}</p>
                                </div>
                                <div>
                                  <Label className="text-muted-foreground">Status</Label>
                                  <div className="mt-1">{getStatusBadge(selectedWithdrawal.status)}</div>
                                </div>
                              </div>
                              
                              <div>
                                <Label className="text-muted-foreground">Payment Details</Label>
                                <pre className="mt-1 p-3 bg-muted rounded-lg text-xs overflow-auto">
                                  {JSON.stringify(selectedWithdrawal.payment_details, null, 2)}
                                </pre>
                              </div>

                              <div>
                                <Label className="text-muted-foreground">Requested At</Label>
                                <p>{new Date(selectedWithdrawal.requested_at).toLocaleString()}</p>
                              </div>

                              {selectedWithdrawal.notes && (
                                <div>
                                  <Label className="text-muted-foreground">Admin Notes</Label>
                                  <p className="text-sm">{selectedWithdrawal.notes}</p>
                                </div>
                              )}

                              {selectedWithdrawal.status === 'pending' && (
                                <>
                                  <div className="space-y-2">
                                    <Label htmlFor="notes">Admin Notes (optional)</Label>
                                    <Textarea
                                      id="notes"
                                      placeholder="Add notes about this withdrawal..."
                                      value={adminNotes}
                                      onChange={(e) => setAdminNotes(e.target.value)}
                                    />
                                  </div>

                                  <div className="flex gap-2">
                                    <Button
                                      className="flex-1 bg-green-600 hover:bg-green-700"
                                      onClick={() => processWithdrawalMutation.mutate({
                                        withdrawalId: selectedWithdrawal.id,
                                        status: 'completed'
                                      })}
                                      disabled={processWithdrawalMutation.isPending}
                                    >
                                      <CheckCircle2 className="h-4 w-4 mr-2" />
                                      Approve & Complete
                                    </Button>
                                    <Button
                                      variant="destructive"
                                      className="flex-1"
                                      onClick={() => processWithdrawalMutation.mutate({
                                        withdrawalId: selectedWithdrawal.id,
                                        status: 'rejected'
                                      })}
                                      disabled={processWithdrawalMutation.isPending}
                                    >
                                      <XCircle className="h-4 w-4 mr-2" />
                                      Reject
                                    </Button>
                                  </div>
                                </>
                              )}
                            </div>
                          )}
                        </DialogContent>
                      </Dialog>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
