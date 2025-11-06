import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Key, Eye, EyeOff, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

export default function AdminApiSettings() {
  const [currentKey, setCurrentKey] = useState('');
  const [newKey, setNewKey] = useState('');
  const [showCurrentKey, setShowCurrentKey] = useState(false);
  const [showNewKey, setShowNewKey] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetchingKey, setFetchingKey] = useState(true);

  useEffect(() => {
    fetchCurrentKey();
  }, []);

  const fetchCurrentKey = async () => {
    try {
      setFetchingKey(true);
      const { data, error } = await supabase
        .from('api_settings')
        .select('key_value')
        .eq('key_name', 'KIE_AI_API_KEY')
        .single();

      if (error) {
        console.error('Error fetching API key:', error);
        setCurrentKey('not_set');
      } else {
        setCurrentKey(data?.key_value || 'not_set');
      }
    } catch (error) {
      console.error('Error:', error);
      setCurrentKey('not_set');
    } finally {
      setFetchingKey(false);
    }
  };

  const handleUpdateKey = async () => {
    if (!newKey.trim()) {
      toast.error('Please enter a new API key');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('update-api-key', {
        body: {
          keyName: 'KIE_AI_API_KEY',
          keyValue: newKey.trim()
        }
      });

      if (error) {
        console.error('Error updating API key:', error);
        toast.error('Failed to update API key');
        return;
      }

      toast.success('API key updated successfully');
      setCurrentKey(newKey.trim());
      setNewKey('');
      setShowNewKey(false);
    } catch (error) {
      console.error('Error:', error);
      toast.error('Failed to update API key');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto p-8 space-y-8">
      <div>
        <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
          API Settings
        </h1>
        <p className="text-muted-foreground mt-2">Manage your external API integrations</p>
      </div>

      <Card className="border-2 shadow-xl">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-primary/10">
              <Key className="h-6 w-6 text-primary" />
            </div>
            <div>
              <CardTitle className="text-2xl">KIE AI API Configuration</CardTitle>
              <CardDescription className="text-base">
                Update your KIE AI API key for video generation services
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6 pt-6">
          <div className="space-y-4">
            {/* Current API Key */}
            <div className="space-y-3">
              <Label htmlFor="current-key" className="text-base font-medium">
                Current KIE AI API Key
              </Label>
              <div className="relative">
                <Input
                  id="current-key"
                  type={showCurrentKey ? "text" : "password"}
                  value={fetchingKey ? "Loading..." : currentKey}
                  disabled
                  className="h-12 text-base bg-muted pr-12"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-10 w-10 p-0"
                  onClick={() => setShowCurrentKey(!showCurrentKey)}
                  disabled={fetchingKey}
                >
                  {showCurrentKey ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                This key is used to authenticate requests to the KIE AI video generation service.
              </p>
            </div>

            {/* New API Key */}
            <div className="space-y-3">
              <Label htmlFor="new-key" className="text-base font-medium">
                New API Key
              </Label>
              <div className="relative">
                <Input
                  id="new-key"
                  type={showNewKey ? "text" : "password"}
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value)}
                  placeholder="Enter new API key"
                  className="h-12 text-base pr-12"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-10 w-10 p-0"
                  onClick={() => setShowNewKey(!showNewKey)}
                >
                  {showNewKey ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
            
            <Button
              onClick={handleUpdateKey}
              size="lg"
              className="w-full shadow-md"
              disabled={loading || !newKey.trim()}
            >
              {loading ? (
                <>
                  <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                  Updating...
                </>
              ) : (
                <>
                  <Key className="h-5 w-5 mr-2" />
                  Update API Key
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
