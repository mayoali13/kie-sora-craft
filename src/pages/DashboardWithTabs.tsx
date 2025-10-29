import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Video, MessageSquare, FolderOpen, LogOut, Coins, Shield } from 'lucide-react';
import Dashboard from './Dashboard';
import ChatPage from './ChatPage';
import ProjectsPage from './ProjectsPage';

export default function DashboardWithTabs() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [coins, setCoins] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const activeTab = searchParams.get('tab') || 'videos';

  useEffect(() => {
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
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      {/* Top Navigation */}
      <nav className="border-b border-border/40 bg-background/80 backdrop-blur-xl sticky top-0 z-50">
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
      <div className="border-b border-border/40 bg-background/95 backdrop-blur-sm sticky top-14 z-40">
        <div className="mx-auto max-w-7xl px-6">
          <Tabs value={activeTab} onValueChange={setTab} className="w-full">
            <TabsList className="h-12 bg-transparent border-0 rounded-none w-full justify-start gap-1">
              <TabsTrigger 
                value="videos" 
                className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"
              >
                <Video className="h-4 w-4 mr-2" />
                Video Creation
              </TabsTrigger>
              <TabsTrigger 
                value="chat" 
                className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"
              >
                <MessageSquare className="h-4 w-4 mr-2" />
                AI Chat
              </TabsTrigger>
              <TabsTrigger 
                value="projects" 
                className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"
              >
                <FolderOpen className="h-4 w-4 mr-2" />
                My Projects
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      {/* Tab Content */}
      <main>
        {activeTab === 'videos' && <Dashboard />}
        {activeTab === 'chat' && <ChatPage />}
        {activeTab === 'projects' && <ProjectsPage />}
      </main>
    </div>
  );
}
