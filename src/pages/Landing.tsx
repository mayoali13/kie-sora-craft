import { Button } from '@/components/ui/button';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Sparkles, Video, ArrowRight } from 'lucide-react';

export default function Landing() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  // Redirect logged-in users to dashboard
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen bg-gradient-subtle">
      {/* Clean minimal nav */}
      <nav className="border-b border-border/50 bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <Video className="h-4 w-4 text-white" />
            </div>
            <span className="text-lg font-semibold">MayoGen</span>
          </div>
          <div className="flex items-center gap-4">
            <Button 
              onClick={() => navigate('/pricing')}
              variant="ghost"
              size="sm"
              className="font-medium"
            >
              Pricing
            </Button>
            <Button 
              onClick={() => navigate(user ? '/dashboard' : '/auth')}
              variant="ghost"
              size="sm"
              className="font-medium"
            >
              {user ? 'Go to Dashboard' : 'Sign in'}
            </Button>
          </div>
        </div>
      </nav>

      {/* Hero section - Gemini style */}
      <main className="container mx-auto px-6">
        <div className="mx-auto max-w-4xl pt-32 pb-20 text-center">
          {/* Badge */}
          <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-2 text-sm font-medium animate-fade-in">
            <Sparkles className="h-4 w-4 text-primary" />
            <span className="text-foreground">AI Video Generation</span>
          </div>
          
          {/* Main headline */}
          <h1 className="mb-6 text-5xl sm:text-7xl font-light tracking-tight leading-tight animate-fade-in text-foreground">
            Create videos with{' '}
            <span className="font-semibold bg-gradient-primary bg-clip-text text-transparent">
              AI
            </span>
          </h1>
          
          {/* Subheadline */}
          <p className="mb-10 text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed animate-fade-in font-light">
            Transform your ideas into professional videos. Just describe what you want, and let AI bring it to life.
          </p>

          {/* CTA */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center animate-fade-in">
            <Button 
              size="lg"
              onClick={() => navigate(user ? '/dashboard' : '/auth')}
              className="bg-primary hover:bg-primary/90 text-white shadow-sm font-medium text-base h-12 px-6 rounded-full"
            >
              Try MayoGen
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>

          {/* Features - minimal cards */}
          <div className="mt-32 grid gap-6 sm:grid-cols-3 text-left">
            <div className="group p-6 rounded-2xl bg-card border border-border hover:border-primary/30 transition-all">
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <Video className="h-5 w-5 text-primary" />
              </div>
              <h3 className="mb-2 text-base font-semibold">AI-Powered</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Advanced AI models generate high-quality videos from your descriptions
              </p>
            </div>

            <div className="group p-6 rounded-2xl bg-card border border-border hover:border-primary/30 transition-all">
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <Sparkles className="h-5 w-5 text-primary" />
              </div>
              <h3 className="mb-2 text-base font-semibold">Fast Generation</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Create professional videos in minutes with simple text prompts
              </p>
            </div>

            <div className="group p-6 rounded-2xl bg-card border border-border hover:border-primary/30 transition-all">
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <ArrowRight className="h-5 w-5 text-primary" />
              </div>
              <h3 className="mb-2 text-base font-semibold">Easy to Use</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                No video editing skills required—just describe your vision
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-20">
        <div className="container mx-auto px-6 py-8">
          <div className="text-center text-sm text-muted-foreground">
            © 2025 MayoGen. Powered by AI.
          </div>
        </div>
      </footer>
    </div>
  );
}
