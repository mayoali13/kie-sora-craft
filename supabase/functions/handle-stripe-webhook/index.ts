import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import Stripe from 'https://esm.sh/stripe@14.21.0';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get Stripe configuration from database
    const { data: stripeSetting, error: settingError } = await supabase
      .from('payment_settings')
      .select('config')
      .eq('payment_method', 'stripe')
      .eq('is_active', true)
      .single();

    if (settingError || !stripeSetting) {
      throw new Error('Stripe is not configured or not active');
    }

    const stripeKey = stripeSetting.config.secret_key;
    if (!stripeKey) {
      throw new Error('Stripe secret key not found in configuration');
    }

    const stripe = new Stripe(stripeKey, {
      apiVersion: '2023-10-16',
    });

    const signature = req.headers.get('stripe-signature');
    if (!signature) {
      throw new Error('No signature provided');
    }

    const body = await req.text();
    const webhookSecret = stripeSetting.config.webhook_secret;
    
    let event;
    try {
      event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
    } catch (err) {
      console.error('Webhook signature verification failed:', err);
      return new Response(JSON.stringify({ error: 'Invalid signature' }), { status: 400 });
    }

    // Handle checkout.session.completed event
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const { planId, userId } = session.metadata || {};

      if (planId && userId) {
        // Update user's plan_id in profiles table
        const { error: updateError } = await supabase
          .from('profiles')
          .update({ plan_id: planId })
          .eq('id', userId);

        if (updateError) {
          console.error('Error updating user plan:', updateError);
        }

        // Create transaction record
        const { error: txError } = await supabase
          .from('payment_transactions')
          .insert({
            user_id: userId,
            plan_id: planId,
            payment_method: 'stripe',
            amount: (session.amount_total || 0) / 100,
            currency: session.currency?.toUpperCase() || 'USD',
            status: 'completed',
            transaction_id: session.id,
            metadata: { session_id: session.id }
          });

        if (txError) {
          console.error('Error creating transaction:', txError);
        }
      }
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (error) {
    console.error('Webhook error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});
