import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Key, Settings } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

export default function AdminApiSettings() {
  const handleUpdateKieApiKey = () => {
    toast.info('Please enter your new KIE AI API key in the form below');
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
              For security reasons, the current API key value is not displayed. Click the button below to securely update it.
            </AlertDescription>
          </Alert>

          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              This key is used to authenticate requests to the KIE AI video generation service.
            </p>
            
            <Button
              onClick={handleUpdateKieApiKey}
              size="lg"
              className="w-full shadow-md"
            >
              <Settings className="h-5 w-5 mr-2" />
              Update KIE AI API Key
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
