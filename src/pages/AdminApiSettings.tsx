import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Key, Loader2, CheckCircle2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

export default function AdminApiSettings() {
  const [kieApiKey, setKieApiKey] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const handleUpdateKieApiKey = async () => {
    if (!kieApiKey.trim()) {
      toast.error('Please enter a valid KIE AI API key');
      return;
    }

    setIsUpdating(true);
    try {
      // The secret update will be handled by the secrets tool
      // For now, show a message to the user
      toast.info('To update the KIE AI API key, please use the button below to securely update the secret.');
    } catch (error: any) {
      toast.error(`Failed to update API key: ${error.message}`);
    } finally {
      setIsUpdating(false);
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
          <Alert>
            <AlertDescription>
              For security reasons, the current API key value is not displayed. Enter a new key below to update it.
            </AlertDescription>
          </Alert>

          <div className="space-y-3">
            <Label htmlFor="kie-api-key" className="text-base font-medium">
              KIE AI API Key
            </Label>
            <Input
              id="kie-api-key"
              type="password"
              placeholder="Enter new KIE AI API key"
              value={kieApiKey}
              onChange={(e) => setKieApiKey(e.target.value)}
              className="h-12 text-base"
            />
            <p className="text-sm text-muted-foreground">
              This key is used to authenticate requests to the KIE AI video generation service.
            </p>
          </div>

          <Button
            onClick={handleUpdateKieApiKey}
            disabled={isUpdating || !kieApiKey.trim()}
            size="lg"
            className="w-full shadow-md"
          >
            {isUpdating ? (
              <Loader2 className="h-5 w-5 animate-spin mr-2" />
            ) : (
              <CheckCircle2 className="h-5 w-5 mr-2" />
            )}
            Update KIE AI API Key
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
