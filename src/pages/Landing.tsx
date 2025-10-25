import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Sparkles, Video, Zap } from 'lucide-react';

export default function Landing() {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-gradient-hero">
      <nav className="container mx-auto flex items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-primary">
            <Video className="h-6 w-6 text-white" />
          </div>
          <span className="text-2xl font-bold">Sora AI Studio</span>
        </div>
        <Button 
          onClick={() => navigate(user ? '/dashboard' : '/auth')}
          className="bg-gradient-primary hover:shadow-glow transition-all"
        >
          {user ? 'Dashboard' : 'Get Started'}
        </Button>
      </nav>

      <main className="container mx-auto px-6 py-20">
        <div className="mx-auto max-w-4xl text-center">
          <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-2 text-sm animate-fade-in">
            <Sparkles className="h-4 w-4 text-accent" />
            <span>Powered by Sora 2 AI</span>
          </div>
          
          <h1 className="mb-6 text-6xl font-bold leading-tight animate-fade-in">
            Create Stunning Videos with{' '}
            <span className="bg-gradient-primary bg-clip-text text-transparent">
              AI Magic
            </span>
          </h1>
          
          <p className="mb-12 text-xl text-muted-foreground animate-fade-in">
            Transform your ideas into professional videos in seconds. No editing skills required.
            Just describe what you want to see, and watch it come to life.
          </p>

          <div className="flex flex-col gap-4 sm:flex-row sm:justify-center animate-fade-in">
            <Button 
              size="lg"
              onClick={() => navigate(user ? '/dashboard' : '/auth')}
              className="bg-gradient-primary text-lg hover:shadow-glow transition-all animate-pulse-glow"
            >
              <Zap className="mr-2 h-5 w-5" />
              Start Creating Now
            </Button>
            <Button 
              size="lg"
              variant="outline"
              onClick={() => navigate('/auth')}
              className="text-lg border-primary/30 hover:bg-primary/10"
            >
              View Examples
            </Button>
          </div>

          <div className="mt-20 grid gap-8 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card p-6 shadow-card animate-fade-in hover:shadow-glow transition-all">
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-gradient-primary">
                <Video className="h-6 w-6 text-white" />
              </div>
              <h3 className="mb-2 text-xl font-semibold">AI-Powered</h3>
              <p className="text-muted-foreground">
                State-of-the-art Sora 2 model generates high-quality videos from text
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6 shadow-card animate-fade-in hover:shadow-glow transition-all">
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-gradient-primary">
                <Zap className="h-6 w-6 text-white" />
              </div>
              <h3 className="mb-2 text-xl font-semibold">Lightning Fast</h3>
              <p className="text-muted-foreground">
                Generate professional videos in minutes, not hours or days
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6 shadow-card animate-fade-in hover:shadow-glow transition-all">
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-gradient-primary">
                <Sparkles className="h-6 w-6 text-white" />
              </div>
              <h3 className="mb-2 text-xl font-semibold">No Skills Needed</h3>
              <p className="text-muted-foreground">
                Simply describe your vision and let AI handle the complex work
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
