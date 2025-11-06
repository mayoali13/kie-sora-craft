import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Sparkles, Video, ArrowRight, Zap, Users, Shield } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import heroBg from '@/assets/hero-bg.jpg';

export default function Landing() {
  const navigate = useNavigate();
  const { user } = useAuth();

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
              onClick={() => navigate(user ? '/dashboard?tab=chat' : '/auth')}
              variant="ghost"
              size="sm"
              className="font-medium"
            >
              {user ? 'Go to Dashboard' : 'Sign in'}
            </Button>
          </div>
        </div>
      </nav>

      {/* Hero section with eye-catching background */}
      <main className="relative overflow-hidden">
        {/* Background Image with Overlay */}
        <div className="absolute inset-0 z-0">
          <div 
            className="absolute inset-0 bg-cover bg-center opacity-20"
            style={{ backgroundImage: `url(${heroBg})` }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/80 via-background/60 to-background" />
        </div>

        <div className="container mx-auto px-6 relative z-10">
          <div className="mx-auto max-w-4xl pt-32 pb-20 text-center">
            {/* Badge */}
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-secondary/80 backdrop-blur-sm px-4 py-2 text-sm font-medium animate-fade-in border border-primary/20">
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="text-foreground">AI Video Generation</span>
            </div>
            
            {/* Main headline with enhanced styling */}
            <h1 className="mb-6 text-5xl sm:text-7xl font-light tracking-tight leading-tight animate-fade-in text-foreground drop-shadow-lg">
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
                onClick={() => navigate(user ? '/dashboard?tab=chat' : '/auth')}
                className="bg-primary hover:bg-primary/90 text-white shadow-lg font-medium text-base h-12 px-6 rounded-full hover:shadow-xl transition-all hover:scale-105"
              >
                Try MayoGen
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>

            {/* Features - minimal cards */}
            <div className="mt-32 grid gap-6 sm:grid-cols-3 text-left">
              <div className="group p-6 rounded-2xl bg-card/80 backdrop-blur-sm border border-border hover:border-primary/30 transition-all hover:shadow-lg hover:scale-105 animate-fade-in" style={{ animationDelay: '0.1s' }}>
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 transition-transform group-hover:scale-110">
                  <Video className="h-5 w-5 text-primary" />
                </div>
                <h3 className="mb-2 text-base font-semibold">AI-Powered</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Advanced AI models generate high-quality videos from your descriptions
                </p>
              </div>

              <div className="group p-6 rounded-2xl bg-card/80 backdrop-blur-sm border border-border hover:border-primary/30 transition-all hover:shadow-lg hover:scale-105 animate-fade-in" style={{ animationDelay: '0.2s' }}>
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 transition-transform group-hover:scale-110">
                  <Sparkles className="h-5 w-5 text-primary" />
                </div>
                <h3 className="mb-2 text-base font-semibold">Fast Generation</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Create professional videos in minutes with simple text prompts
                </p>
              </div>

              <div className="group p-6 rounded-2xl bg-card/80 backdrop-blur-sm border border-border hover:border-primary/30 transition-all hover:shadow-lg hover:scale-105 animate-fade-in" style={{ animationDelay: '0.3s' }}>
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 transition-transform group-hover:scale-110">
                  <ArrowRight className="h-5 w-5 text-primary" />
                </div>
                <h3 className="mb-2 text-base font-semibold">Easy to Use</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  No video editing skills required—just describe your vision
                </p>
              </div>
            </div>
          </div>

          {/* How It Works */}
          <div className="mt-32 animate-fade-in">
            <div className="text-center mb-16">
              <h2 className="text-3xl sm:text-4xl font-semibold mb-4">How It Works</h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Create professional videos in three simple steps
              </p>
            </div>
            <div className="grid gap-8 sm:grid-cols-3">
              <div className="text-center animate-fade-in" style={{ animationDelay: '0.1s' }}>
                <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xl transition-transform hover:scale-110 hover:rotate-12">
                  1
                </div>
                <h3 className="mb-2 text-lg font-semibold">Describe Your Vision</h3>
                <p className="text-sm text-muted-foreground">
                  Simply type what you want to create in natural language
                </p>
              </div>
              <div className="text-center animate-fade-in" style={{ animationDelay: '0.2s' }}>
                <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xl transition-transform hover:scale-110 hover:rotate-12">
                  2
                </div>
                <h3 className="mb-2 text-lg font-semibold">AI Generates</h3>
                <p className="text-sm text-muted-foreground">
                  Our AI processes your request and creates high-quality video content
                </p>
              </div>
              <div className="text-center animate-fade-in" style={{ animationDelay: '0.3s' }}>
                <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xl transition-transform hover:scale-110 hover:rotate-12">
                  3
                </div>
                <h3 className="mb-2 text-lg font-semibold">Download & Share</h3>
                <p className="text-sm text-muted-foreground">
                  Get your video in minutes and share it anywhere
                </p>
              </div>
            </div>
          </div>

          {/* Use Cases */}
          <div className="mt-32 animate-fade-in">
            <div className="text-center mb-16">
              <h2 className="text-3xl sm:text-4xl font-semibold mb-4">Perfect For</h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                MayoGen adapts to your creative needs
              </p>
            </div>
            <div className="grid gap-6 sm:grid-cols-3">
              <div className="group p-8 rounded-2xl bg-card border border-border transition-all hover:border-primary/30 hover:shadow-lg hover:scale-105 animate-fade-in" style={{ animationDelay: '0.1s' }}>
                <Zap className="h-8 w-8 text-primary mb-4 transition-transform group-hover:scale-110 group-hover:rotate-12" />
                <h3 className="mb-3 text-lg font-semibold">Content Creators</h3>
                <p className="text-sm text-muted-foreground">
                  Generate engaging videos for social media, YouTube, or your blog in minutes
                </p>
              </div>
              <div className="group p-8 rounded-2xl bg-card border border-border transition-all hover:border-primary/30 hover:shadow-lg hover:scale-105 animate-fade-in" style={{ animationDelay: '0.2s' }}>
                <Users className="h-8 w-8 text-primary mb-4 transition-transform group-hover:scale-110 group-hover:rotate-12" />
                <h3 className="mb-3 text-lg font-semibold">Marketing Teams</h3>
                <p className="text-sm text-muted-foreground">
                  Create promotional videos, ads, and marketing content at scale
                </p>
              </div>
              <div className="group p-8 rounded-2xl bg-card border border-border transition-all hover:border-primary/30 hover:shadow-lg hover:scale-105 animate-fade-in" style={{ animationDelay: '0.3s' }}>
                <Shield className="h-8 w-8 text-primary mb-4 transition-transform group-hover:scale-110 group-hover:rotate-12" />
                <h3 className="mb-3 text-lg font-semibold">Businesses</h3>
                <p className="text-sm text-muted-foreground">
                  Produce product demos, training videos, and internal communications
                </p>
              </div>
            </div>
          </div>

          {/* FAQ Section */}
          <div className="mt-32 max-w-3xl mx-auto animate-fade-in">
            <div className="text-center mb-12">
              <h2 className="text-3xl sm:text-4xl font-semibold mb-4">Frequently Asked Questions</h2>
              <p className="text-muted-foreground">
                Everything you need to know about MayoGen
              </p>
            </div>
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="item-1">
                <AccordionTrigger className="text-left">
                  What is MayoGen?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  MayoGen is an AI-powered video generation platform that transforms your text descriptions into professional-quality videos. Simply describe what you want, and our AI brings it to life.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-2">
                <AccordionTrigger className="text-left">
                  How long does it take to generate a video?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  Most videos are generated within 2-5 minutes, depending on the complexity and length of your request. You'll receive a notification when your video is ready.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-3">
                <AccordionTrigger className="text-left">
                  Do I need video editing experience?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  No! That's the beauty of MayoGen. You don't need any video editing skills or technical knowledge. Just describe your vision in plain language, and our AI handles the rest.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-4">
                <AccordionTrigger className="text-left">
                  What formats are supported?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  MayoGen generates videos in high-quality MP4 format, which is compatible with all major platforms including YouTube, Instagram, TikTok, and more.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-5">
                <AccordionTrigger className="text-left">
                  Can I use the videos commercially?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  Yes! All videos generated with MayoGen can be used for commercial purposes. You retain full rights to the content you create.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-6">
                <AccordionTrigger className="text-left">
                  What if I'm not satisfied with the result?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  You can refine your prompts and generate new versions until you're happy with the result. Our AI learns from your feedback to create better videos.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>

          {/* CTA Section */}
          <div className="mt-32 mb-20 text-center p-12 rounded-3xl bg-gradient-to-br from-primary/10 to-accent/10 border border-primary/20 animate-fade-in animate-pulse-glow">
            <h2 className="text-3xl sm:text-4xl font-semibold mb-4">
              Ready to Create Amazing Videos?
            </h2>
            <p className="text-muted-foreground mb-8 max-w-2xl mx-auto">
              Join thousands of creators using AI to bring their ideas to life
            </p>
            <Button 
              size="lg"
              onClick={() => navigate(user ? '/dashboard?tab=chat' : '/auth')}
              className="bg-primary hover:bg-primary/90 text-white shadow-sm font-medium text-base h-12 px-8 rounded-full hover:scale-105 transition-transform"
            >
              Get Started Now
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      </main>

      {/* Enhanced Footer */}
      <footer className="border-t border-border mt-20 bg-secondary/30">
        <div className="container mx-auto px-6 py-12">
          <div className="grid gap-8 sm:grid-cols-4 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
                  <Video className="h-4 w-4 text-white" />
                </div>
                <span className="text-lg font-semibold">MayoGen</span>
              </div>
              <p className="text-sm text-muted-foreground">
                AI-powered video generation platform. Transform ideas into professional videos.
              </p>
            </div>
            <div>
              <h3 className="font-semibold mb-4">Product</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>
                  <button onClick={() => navigate('/pricing')} className="hover:text-foreground transition-colors">
                    Pricing
                  </button>
                </li>
                <li>
                  <button onClick={() => navigate('/dashboard?tab=chat')} className="hover:text-foreground transition-colors">
                    Dashboard
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold mb-4">Resources</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>
                  <a href="#faq" className="hover:text-foreground transition-colors">
                    FAQ
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-foreground transition-colors">
                    How It Works
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold mb-4">Legal</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>
                  <a href="#" className="hover:text-foreground transition-colors">
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-foreground transition-colors">
                    Terms of Service
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="pt-8 border-t border-border text-center text-sm text-muted-foreground">
            © 2025 MayoGen. All rights reserved. Powered by AI.
          </div>
        </div>
      </footer>
    </div>
  );
}