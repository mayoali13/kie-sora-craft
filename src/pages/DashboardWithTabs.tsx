import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Video, MessageSquare, LogOut, Coins, Shield, Users } from 'lucide-react';
import Dashboard from './Dashboard';
import ChatPage from './ChatPage';
import { ReferralSection } from '@/components/ReferralSection';

export default function DashboardWithTabs() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [coins, setCoins] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const activeTab = searchParams.get('tab') || 'chat';

  useEffect(() => {
    // Set default tab to chat if no tab is specified
    if (!searchParams.get('tab')) {
      setSearchParams({ tab: 'chat' }, { replace: true });
    }
    loadCoins();
    checkAdmin();
  }, []);

  const loadCoins = async () => {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('coins')
        .eq('id', user?.id)
        .single();
      setCoins(data?.coins || 0);
    } catch (error) {
      console.error('Error loading coins:', error);
    }
  };

  const checkAdmin = async () => {
    try {
      const { data } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user?.id)
        .eq('role', 'admin')
        .maybeSingle();
      setIsAdmin(!!data);
    } catch (error) {
      console.error('Error checking admin:', error);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  const setTab = (value: string) => {
    setSearchParams({ tab: value });
  };

  return (
    <div className="h-screen overflow-hidden bg-gradient-to-b from-background to-muted/20 flex flex-col">
      {/* Top Navigation */}
      <nav className="border-b border-border/40 bg-background/80 backdrop-blur-xl flex-shrink-0 z-50">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex h-14 items-center justify-between">
            <h1 className="text-lg font-medium">Video Generator</h1>
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="sm" onClick={() => navigate('/pricing')}>
                Pricing
              </Button>
              {isAdmin && (
                <Button variant="ghost" size="sm" onClick={() => navigate('/admin')}>
                  <Shield className="h-4 w-4" />
                </Button>
              )}
              <div className="flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5">
                <Coins className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium">{coins}</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSignOut}
                className="rounded-full h-8 w-8 p-0"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Tabs Navigation */}
      <div className="border-b border-border/40 bg-background/95 backdrop-blur-sm flex-shrink-0 z-40">
        <div className="mx-auto max-w-7xl px-4 md:px-6 py-3 md:py-4">
          <Tabs value={activeTab} onValueChange={setTab} className="w-full">
            <TabsList className="h-10 md:h-11 bg-muted/50 rounded-full mx-auto w-full md:w-fit px-1">
              <TabsTrigger 
                value="chat" 
                className="rounded-full flex-1 md:flex-none md:px-4 text-sm md:text-base data-[state=active]:bg-background data-[state=active]:shadow-sm"
              >
                <MessageSquare className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">AI Chat</span>
                <span className="sm:hidden">Chat</span>
              </TabsTrigger>
              <TabsTrigger 
                value="videos" 
                className="rounded-full flex-1 md:flex-none md:px-4 text-sm md:text-base data-[state=active]:bg-background data-[state=active]:shadow-sm"
              >
                <Video className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">Video Creation</span>
                <span className="sm:hidden">Videos</span>
              </TabsTrigger>
              <TabsTrigger 
                value="referral" 
                className="rounded-full flex-1 md:flex-none md:px-4 text-sm md:text-base data-[state=active]:bg-background data-[state=active]:shadow-sm"
              >
                <Users className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">Referral</span>
                <span className="sm:hidden">Refer</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      {/* Tab Content */}
      <main className="flex-1 overflow-hidden">
        {activeTab === 'videos' && <Dashboard />}
        {activeTab === 'chat' && <ChatPage />}
        {activeTab === 'referral' && (
          <div className="h-full overflow-auto">
            <div className="max-w-5xl mx-auto p-6">
              <div className="mb-8">
                <h2 className="text-3xl font-bold mb-2">Referral Program</h2>
                <p className="text-muted-foreground">
                  Invite friends and earn 30% commission when they make their first purchase
                </p>
              </div>
              <ReferralSection />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
