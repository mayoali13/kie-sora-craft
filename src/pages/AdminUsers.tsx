import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Coins, Crown, Plus, Minus, Ban, Trash2, Edit, Mail, CheckCircle, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { SidebarProvider } from '@/components/ui/sidebar';
import { AdminSidebar } from '@/components/AdminSidebar';
import { z } from 'zod';

interface Profile {
  id: string;
  email: string;
  coins: number;
  plan: string;
  created_at: string;
  status: string;
}

interface PricingPlan {
  id: string;
  name: string;
  price: number;
}

const emailSchema = z.string().email({ message: "Invalid email address" }).max(255, { message: "Email must be less than 255 characters" });

export default function AdminUsers() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [pricingPlans, setPricingPlans] = useState<PricingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<Profile | null>(null);
  const [coinAmount, setCoinAmount] = useState(0);
  const [selectedPlan, setSelectedPlan] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    loadProfiles();
    loadPricingPlans();
  }, []);

  const loadProfiles = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setProfiles(data || []);
    } catch (error) {
      console.error('Error loading profiles:', error);
      toast({
        title: 'Error',
        description: 'Failed to load users',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const loadPricingPlans = async () => {
    try {
      const { data, error } = await supabase
        .from('pricing_plans')
        .select('id, name, price')
        .eq('is_active', true)
        .order('display_order', { ascending: true });

      if (error) throw error;
      setPricingPlans(data || []);
    } catch (error) {
      console.error('Error loading pricing plans:', error);
    }
  };

  const handleUpdateCoins = async (userId: string, amount: number, operation: 'add' | 'subtract') => {
    try {
      if (amount <= 0) {
        toast({
          title: 'Invalid Amount',
          description: 'Amount must be greater than 0',
          variant: 'destructive',
        });
        return;
      }

      const user = profiles.find(p => p.id === userId);
      if (!user) return;

      const newCoins = operation === 'add' 
        ? user.coins + amount 
        : Math.max(0, user.coins - amount);

      const { error } = await supabase.rpc('admin_update_user_coins', {
        target_user_id: userId,
        new_coins: newCoins,
      });

      if (error) throw error;

      toast({
        title: 'Success',
        description: `Coins ${operation === 'add' ? 'added' : 'subtracted'} successfully`,
      });

      await loadProfiles();
      setSelectedUser(null);
      setCoinAmount(0);
    } catch (error: any) {
      console.error('Error updating coins:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to update coins',
        variant: 'destructive',
      });
    }
  };

  const handleUpdatePlan = async (userId: string, plan: string) => {
    try {
      const { error } = await supabase.rpc('admin_update_user_plan', {
        target_user_id: userId,
        new_plan: plan,
      });

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Plan updated successfully',
      });

      await loadProfiles();
      setSelectedUser(null);
      setSelectedPlan('');
    } catch (error: any) {
      console.error('Error updating plan:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to update plan',
        variant: 'destructive',
      });
    }
  };

  const handleUpdateEmail = async (userId: string, email: string) => {
    try {
      const validation = emailSchema.safeParse(email.trim());
      if (!validation.success) {
        setEmailError(validation.error.errors[0].message);
        return;
      }

      const { error } = await supabase.rpc('admin_update_user_email', {
        target_user_id: userId,
        new_email: email.trim(),
      });

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Email updated successfully',
      });

      await loadProfiles();
      setSelectedUser(null);
      setEditEmail('');
      setEmailError('');
    } catch (error: any) {
      console.error('Error updating email:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to update email',
        variant: 'destructive',
      });
    }
  };

  const handleToggleBan = async (userId: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === 'banned' ? 'active' : 'banned';
      
      const { error } = await supabase.rpc('admin_update_user_status', {
        target_user_id: userId,
        new_status: newStatus,
      });

      if (error) throw error;

      toast({
        title: 'Success',
        description: `User ${newStatus === 'banned' ? 'banned' : 'unbanned'} successfully`,
      });

      await loadProfiles();
    } catch (error: any) {
      console.error('Error updating status:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to update user status',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      const { error } = await supabase.rpc('admin_delete_user', {
        target_user_id: userId,
      });

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'User deleted successfully',
      });

      await loadProfiles();
    } catch (error: any) {
      console.error('Error deleting user:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete user',
        variant: 'destructive',
      });
    }
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AdminSidebar />
        <main className="flex-1 p-8 overflow-auto">
          <div className="max-w-7xl mx-auto">
            <div className="mb-8">
              <h1 className="text-3xl font-bold">User Management</h1>
              <p className="text-muted-foreground mt-2">
                Full control over user accounts, coins, and subscriptions
              </p>
            </div>

            {loading ? (
              <div className="text-center py-12">Loading users...</div>
            ) : (
              <div className="grid gap-4">
                {profiles.map((profile) => (
                  <Card key={profile.id} className={profile.status === 'banned' ? 'border-destructive' : ''}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3">
                            <CardTitle className="text-lg">{profile.email}</CardTitle>
                            {profile.status === 'banned' && (
                              <Badge variant="destructive" className="flex items-center gap-1">
                                <XCircle className="h-3 w-3" />
                                Banned
                              </Badge>
                            )}
                            {profile.status === 'active' && (
                              <Badge variant="outline" className="flex items-center gap-1 text-green-600 border-green-600">
                                <CheckCircle className="h-3 w-3" />
                                Active
                              </Badge>
                            )}
                          </div>
                          <CardDescription className="mt-1">
                            Joined {new Date(profile.created_at).toLocaleDateString()}
                          </CardDescription>
                        </div>
                        <div className="flex items-center gap-3">
                          <Badge variant="secondary" className="flex items-center gap-1">
                            <Coins className="h-3 w-3" />
                            {profile.coins} coins
                          </Badge>
                          <Badge variant="outline" className="flex items-center gap-1">
                            <Crown className="h-3 w-3" />
                            {profile.plan}
                          </Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-2">
                        {/* Edit Email */}
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelectedUser(profile);
                                setEditEmail(profile.email);
                                setEmailError('');
                              }}
                            >
                              <Mail className="h-4 w-4 mr-2" />
                              Edit Email
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Edit Email</DialogTitle>
                              <DialogDescription>
                                Update email address for this user
                              </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4 mt-4">
                              <div>
                                <Label htmlFor="edit-email">Email Address</Label>
                                <Input
                                  id="edit-email"
                                  type="email"
                                  value={editEmail}
                                  onChange={(e) => {
                                    setEditEmail(e.target.value);
                                    setEmailError('');
                                  }}
                                  placeholder="user@example.com"
                                  className={emailError ? 'border-destructive' : ''}
                                />
                                {emailError && (
                                  <p className="text-sm text-destructive mt-1">{emailError}</p>
                                )}
                              </div>
                              <Button
                                onClick={() => handleUpdateEmail(profile.id, editEmail)}
                                className="w-full"
                                disabled={!editEmail || editEmail === profile.email}
                              >
                                Update Email
                              </Button>
                            </div>
                          </DialogContent>
                        </Dialog>

                        {/* Manage Coins */}
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelectedUser(profile);
                                setCoinAmount(0);
                              }}
                            >
                              <Coins className="h-4 w-4 mr-2" />
                              Manage Coins
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Manage Coins</DialogTitle>
                              <DialogDescription>
                                Add or subtract coins for {profile.email}
                              </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4 mt-4">
                              <div>
                                <Label>Current Coins: {profile.coins}</Label>
                              </div>
                              <div>
                                <Label htmlFor="coin-amount">Amount</Label>
                                <Input
                                  id="coin-amount"
                                  type="number"
                                  min="1"
                                  value={coinAmount || ''}
                                  onChange={(e) => setCoinAmount(Number(e.target.value))}
                                  placeholder="Enter amount"
                                />
                              </div>
                              <div className="flex gap-2">
                                <Button
                                  onClick={() => handleUpdateCoins(profile.id, coinAmount, 'add')}
                                  className="flex-1"
                                  disabled={coinAmount <= 0}
                                >
                                  <Plus className="h-4 w-4 mr-2" />
                                  Add Coins
                                </Button>
                                <Button
                                  onClick={() => handleUpdateCoins(profile.id, coinAmount, 'subtract')}
                                  variant="outline"
                                  className="flex-1"
                                  disabled={coinAmount <= 0}
                                >
                                  <Minus className="h-4 w-4 mr-2" />
                                  Subtract Coins
                                </Button>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>

                        {/* Change Plan */}
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelectedUser(profile);
                                setSelectedPlan(profile.plan);
                              }}
                            >
                              <Crown className="h-4 w-4 mr-2" />
                              Change Plan
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Change Plan</DialogTitle>
                              <DialogDescription>
                                Update subscription plan for {profile.email}
                              </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4 mt-4">
                              <div>
                                <Label>Current Plan: {profile.plan}</Label>
                              </div>
                              <div>
                                <Label htmlFor="plan-select">Select New Plan</Label>
                                <Select value={selectedPlan} onValueChange={setSelectedPlan}>
                                  <SelectTrigger id="plan-select">
                                    <SelectValue placeholder="Select a plan" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="free">Free</SelectItem>
                                    {pricingPlans.map((plan) => (
                                      <SelectItem key={plan.id} value={plan.name.toLowerCase()}>
                                        {plan.name} - ${plan.price}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                              <Button
                                onClick={() => handleUpdatePlan(profile.id, selectedPlan)}
                                className="w-full"
                                disabled={!selectedPlan || selectedPlan === profile.plan}
                              >
                                Update Plan
                              </Button>
                            </div>
                          </DialogContent>
                        </Dialog>

                        {/* Ban/Unban */}
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant={profile.status === 'banned' ? 'default' : 'destructive'}
                              size="sm"
                            >
                              <Ban className="h-4 w-4 mr-2" />
                              {profile.status === 'banned' ? 'Unban' : 'Ban'}
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>
                                {profile.status === 'banned' ? 'Unban User' : 'Ban User'}
                              </AlertDialogTitle>
                              <AlertDialogDescription>
                                {profile.status === 'banned' 
                                  ? `Are you sure you want to unban ${profile.email}? They will regain full access.`
                                  : `Are you sure you want to ban ${profile.email}? They will lose access to their account.`
                                }
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleToggleBan(profile.id, profile.status)}>
                                {profile.status === 'banned' ? 'Unban' : 'Ban'}
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>

                        {/* Delete */}
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="destructive"
                              size="sm"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete User</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to permanently delete {profile.email}? This action cannot be undone and will delete all their data including projects and videos.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction 
                                onClick={() => handleDeleteUser(profile.id)}
                                className="bg-destructive hover:bg-destructive/90"
                              >
                                Delete Permanently
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}
