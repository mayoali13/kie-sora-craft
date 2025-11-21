import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { userId, ipAddress, deviceFingerprint } = await req.json();

    if (!userId || !ipAddress) {
      throw new Error('userId and ipAddress are required');
    }

    console.log('Recording signup - IP:', ipAddress, 'Device:', deviceFingerprint, 'User:', userId);

    // Create Supabase client with service role
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Record the IP address and device fingerprint
    const { error: insertError } = await supabase
      .from('registration_ips')
      .insert({
        ip_address: ipAddress,
        user_id: userId,
        device_fingerprint: deviceFingerprint,
      });

    if (insertError) {
      console.error('Error recording IP/device:', insertError);
      // Don't throw error - we don't want to block the signup process
      // if recording fails
    } else {
      console.log('Successfully recorded IP and device for user:', userId);
    }

    return new Response(
      JSON.stringify({ success: true }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error in record-signup-ip:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 200, // Return 200 to not block signup
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});