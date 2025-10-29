import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Coins, Crown, Plus, Minus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { SidebarProvider } from '@/components/ui/sidebar';
import { AdminSidebar } from '@/components/AdminSidebar';

interface Profile {
  id: string;
  email: string;
  coins: number;
  plan: string;
  created_at: string;
}

interface PricingPlan {
  id: string;
  name: string;
  price: number;
}

export default function AdminUsers() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [pricingPlans, setPricingPlans] = useState<PricingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<Profile | null>(null);
  const [coinAmount, setCoinAmount] = useState(0);
  const [selectedPlan, setSelectedPlan] = useState('');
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
      const user = profiles.find(p => p.id === userId);
      if (!user) return;

      const newCoins = operation === 'add' 
        ? user.coins + amount 
        : Math.max(0, user.coins - amount);

      const { data, error } = await supabase.rpc('admin_update_user_coins', {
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
      const { data, error } = await supabase.rpc('admin_update_user_plan', {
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

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AdminSidebar />
        <main className="flex-1 p-8 overflow-auto">
          <div className="max-w-7xl mx-auto">
            <div className="mb-8">
              <h1 className="text-3xl font-bold">User Management</h1>
              <p className="text-muted-foreground mt-2">
                Manage user coins and subscription plans
              </p>
            </div>

            {loading ? (
              <div className="text-center py-12">Loading users...</div>
            ) : (
              <div className="grid gap-4">
                {profiles.map((profile) => (
                  <Card key={profile.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="text-lg">{profile.email}</CardTitle>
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
                      <div className="flex gap-2">
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setSelectedUser(profile)}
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
                                  min="0"
                                  value={coinAmount}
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
