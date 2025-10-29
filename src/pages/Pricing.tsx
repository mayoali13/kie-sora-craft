import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Check, Video } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useState } from 'react';
import { PaymentMethodSelector } from '@/components/PaymentMethodSelector';
import { useAuth } from '@/hooks/useAuth';
import { Badge } from '@/components/ui/badge';

interface PricingPlan {
  id: string;
  name: string;
  price: number;
  currency: string;
  features: string[];
  display_order: number;
  supports_long_video: boolean;
}

export default function Pricing() {
  const { user } = useAuth();
  const [selectedPlan, setSelectedPlan] = useState<PricingPlan | null>(null);
  
  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['pricing-plans'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('pricing_plans')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true });
      
      if (error) throw error;
      return data as PricingPlan[];
    },
  });

  const whatsappUrl = 'https://wa.me/+19518897819';

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="h-32 w-32 animate-pulse rounded-full bg-gradient-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <Link to="/" className="flex items-center gap-2">
            <span className="text-2xl">🎬</span>
            <span className="text-xl font-bold">MayoGen</span>
          </Link>
          <Link to="/auth">
            <Button>Sign In</Button>
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 text-center">
        <div className="container mx-auto px-4">
          <h1 className="text-5xl font-bold mb-6">
            Choose Your Perfect Plan
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Transform your ideas into stunning videos with AI-powered generation. Select the plan that fits your needs.
          </p>
        </div>
      </section>

      {/* Pricing Cards */}
      <section className="pb-20">
        <div className="container mx-auto px-4">
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3 max-w-6xl mx-auto">
            {plans.map((plan) => (
              <Card key={plan.id} className="flex flex-col">
                <CardHeader>
                  <CardTitle className="text-2xl">{plan.name}</CardTitle>
                  <CardDescription className="text-3xl font-bold mt-4">
                    {plan.currency} ${plan.price}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col">
                  {plan.supports_long_video && (
                    <Badge variant="secondary" className="mb-4 w-fit">
                      <Video className="h-3 w-3 mr-1" />
                      Long Videos Supported
                    </Badge>
                  )}
                  <ul className="space-y-3 mb-8 flex-1">
                    {plan.features.map((feature, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    className="w-full"
                    size="lg"
                    onClick={() => {
                      if (user) {
                        setSelectedPlan(plan);
                      } else {
                        // Redirect to auth if not logged in
                        window.location.href = '/auth';
                      }
                    }}
                  >
                    {user ? 'Choose Plan' : 'Sign Up to Continue'}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          {plans.length === 0 && (
            <div className="text-center py-12">
              <p className="text-muted-foreground text-lg">
                Pricing plans coming soon. Contact us for more information.
              </p>
              <Button
                asChild
                className="mt-6"
                size="lg"
              >
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Contact Sales
                </a>
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* Payment Dialog */}
      <Dialog open={!!selectedPlan} onOpenChange={() => setSelectedPlan(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Complete Your Purchase</DialogTitle>
            <DialogDescription>
              Select your preferred payment method to continue
            </DialogDescription>
          </DialogHeader>
          {selectedPlan && (
            <PaymentMethodSelector
              planId={selectedPlan.id}
              planName={selectedPlan.name}
              amount={selectedPlan.price}
              onSuccess={() => setSelectedPlan(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
