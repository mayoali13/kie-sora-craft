import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Coins, Crown, Plus, Minus, Ban, Trash2, Edit, Mail, CheckCircle, XCircle, Video, Eye } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { SidebarProvider } from '@/components/ui/sidebar';
import { AdminSidebar } from '@/components/AdminSidebar';
import { z } from 'zod';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { format } from 'date-fns';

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

interface VideoTask {
  id: string;
  project_name: string;
  prompt: string;
  state: string;
  created_at: string;
  generation_type: string;
  result_urls: string[] | null;
  source_image_url: string | null;
  aspect_ratio: string;
  n_frames: string;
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
  const [videoCounts, setVideoCounts] = useState<Record<string, number>>({});
  const [selectedUserVideos, setSelectedUserVideos] = useState<VideoTask[]>([]);
  const [videoHistoryOpen, setVideoHistoryOpen] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    loadProfiles();
    loadPricingPlans();
    loadVideoCounts();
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

  const loadVideoCounts = async () => {
    try {
      const { data, error } = await supabase
        .from('generation_tasks')
        .select('user_id');

      if (error) throw error;

      const counts: Record<string, number> = {};
      data?.forEach((task) => {
        counts[task.user_id] = (counts[task.user_id] || 0) + 1;
      });

      setVideoCounts(counts);
    } catch (error) {
      console.error('Error loading video counts:', error);
    }
  };

  const loadUserVideoHistory = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('generation_tasks')
        .select('id, project_name, prompt, state, created_at, generation_type, result_urls, source_image_url, aspect_ratio, n_frames')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSelectedUserVideos(data || []);
      setVideoHistoryOpen(true);
    } catch (error) {
      console.error('Error loading user video history:', error);
      toast({
        title: 'Error',
        description: 'Failed to load video history',
        variant: 'destructive',
      });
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
                          <Badge variant="outline" className="flex items-center gap-1">
                            <Video className="h-3 w-3" />
                            {videoCounts[profile.id] || 0} videos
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
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedUser(profile);
                            loadUserVideoHistory(profile.id);
                          }}
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          View Video History
                        </Button>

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

          {/* Video History Dialog */}
          <Dialog open={videoHistoryOpen} onOpenChange={setVideoHistoryOpen}>
            <DialogContent className="max-w-6xl max-h-[85vh]">
              <DialogHeader>
                <DialogTitle>Video Generation History</DialogTitle>
                <DialogDescription>
                  {selectedUser ? `All video generations for ${selectedUser.email} - Total: ${selectedUserVideos.length} videos` : 'Video generation history'}
                </DialogDescription>
              </DialogHeader>
              <ScrollArea className="h-[600px] pr-4">
                {selectedUserVideos.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No video generations found for this user.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {selectedUserVideos.map((video) => (
                      <Card key={video.id}>
                        <CardHeader className="pb-3">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <CardTitle className="text-base">{video.project_name}</CardTitle>
                              <CardDescription className="mt-1">
                                {video.prompt}
                              </CardDescription>
                            </div>
                            <div className="flex items-center gap-2 ml-4">
                              <Badge variant="outline">{video.generation_type}</Badge>
                              <Badge 
                                variant={
                                  video.state === 'completed' ? 'default' : 
                                  video.state === 'failed' ? 'destructive' : 
                                  'secondary'
                                }
                              >
                                {video.state}
                              </Badge>
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="grid gap-3">
                            <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                              <span>Created: {format(new Date(video.created_at), 'MMM d, yyyy HH:mm')}</span>
                              <span>Aspect Ratio: {video.aspect_ratio}</span>
                              <span>Frames: {video.n_frames}</span>
                            </div>

                            {video.source_image_url && (
                              <div>
                                <Label className="text-xs text-muted-foreground">Source Image:</Label>
                                <div className="mt-1 flex items-center gap-2">
                                  <img 
                                    src={video.source_image_url} 
                                    alt="Source" 
                                    className="h-20 w-auto rounded border"
                                  />
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => window.open(video.source_image_url!, '_blank')}
                                  >
                                    View Full
                                  </Button>
                                </div>
                              </div>
                            )}

                            {video.state === 'completed' && video.result_urls && video.result_urls.length > 0 ? (
                              <div>
                                <Label className="text-xs text-muted-foreground">Generated Videos:</Label>
                                <div className="mt-2 space-y-3">
                                  {video.result_urls.map((url, index) => (
                                    <div key={index} className="space-y-2">
                                      <div className="flex items-center justify-between">
                                        <p className="text-sm font-medium">Video {index + 1}</p>
                                        <div className="flex gap-2">
                                          <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => window.open(url, '_blank')}
                                          >
                                            Open in New Tab
                                          </Button>
                                          <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => {
                                              navigator.clipboard.writeText(url);
                                              toast({
                                                title: 'Copied!',
                                                description: 'Video URL copied to clipboard',
                                              });
                                            }}
                                          >
                                            Copy URL
                                          </Button>
                                        </div>
                                      </div>
                                      <video 
                                        controls 
                                        className="w-full rounded-lg border"
                                        preload="metadata"
                                      >
                                        <source src={url} type="video/mp4" />
                                        Your browser does not support the video tag.
                                      </video>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ) : video.state === 'failed' ? (
                              <div className="p-3 bg-destructive/10 rounded-lg text-sm text-destructive">
                                Video generation failed
                              </div>
                            ) : (
                              <div className="p-3 bg-muted/50 rounded-lg text-sm text-muted-foreground">
                                Video is being generated...
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </DialogContent>
          </Dialog>
        </main>
      </div>
    </SidebarProvider>
  );
}
