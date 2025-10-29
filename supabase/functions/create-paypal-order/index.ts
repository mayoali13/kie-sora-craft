import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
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

    // Get PayPal configuration from database
    const { data: paypalSetting, error: settingError } = await supabase
      .from('payment_settings')
      .select('config')
      .eq('payment_method', 'paypal')
      .eq('is_active', true)
      .single();

    if (settingError || !paypalSetting) {
      throw new Error('PayPal is not configured or not active');
    }

    const paypalClientId = paypalSetting.config.client_id;
    const paypalSecret = paypalSetting.config.secret;
    const paypalMode = paypalSetting.config.mode || 'sandbox';

    if (!paypalClientId || !paypalSecret) {
      throw new Error('PayPal credentials not found in configuration');
    }

    const paypalBaseUrl = paypalMode === 'live' 
      ? 'https://api-m.paypal.com'
      : 'https://api-m.sandbox.paypal.com';

    const { planId, planName, amount, currency = 'USD', userId } = await req.json();

    // Get PayPal access token
    const authResponse = await fetch(`${paypalBaseUrl}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${btoa(`${paypalClientId}:${paypalSecret}`)}`,
      },
      body: 'grant_type=client_credentials',
    });

    const authData = await authResponse.json();
    const accessToken = authData.access_token;

    // Create PayPal order
    const orderResponse = await fetch(`${paypalBaseUrl}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [{
          description: planName,
          amount: {
            currency_code: currency,
            value: amount.toFixed(2),
          },
          custom_id: JSON.stringify({ planId, userId }),
        }],
        application_context: {
          return_url: `${req.headers.get('origin')}/dashboard?payment=success`,
          cancel_url: `${req.headers.get('origin')}/pricing?payment=cancelled`,
        },
      }),
    });

    const orderData = await orderResponse.json();

    if (!orderData.id) {
      throw new Error('Failed to create PayPal order');
    }

    // Get approval URL
    const approvalUrl = orderData.links.find((link: any) => link.rel === 'approve')?.href;

    return new Response(
      JSON.stringify({ 
        orderId: orderData.id,
        url: approvalUrl 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('Error creating PayPal order:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});
