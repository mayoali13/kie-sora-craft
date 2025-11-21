import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-forwarded-for, x-real-ip',
};

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { deviceFingerprint } = await req.json();
    
    // Get the IP address from various possible headers
    const forwardedFor = req.headers.get('x-forwarded-for');
    const realIp = req.headers.get('x-real-ip');
    const clientIp = forwardedFor?.split(',')[0].trim() || realIp || 'unknown';

    console.log('Checking signup - IP:', clientIp, 'Device:', deviceFingerprint);

    // Create Supabase client with service role to bypass RLS
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Check if this IP OR device fingerprint already has an account
    const { data: existingRecords, error: checkError } = await supabase
      .from('registration_ips')
      .select('id, user_id, ip_address, device_fingerprint')
      .or(`ip_address.eq.${clientIp},device_fingerprint.eq.${deviceFingerprint}`)
      .limit(1);

    if (checkError) {
      console.error('Error checking IP/device:', checkError);
      throw checkError;
    }

    // If IP or device already exists, deny signup
    if (existingRecords && existingRecords.length > 0) {
      console.log('Account already exists - IP:', clientIp, 'Device:', deviceFingerprint);
      return new Response(
        JSON.stringify({
          allowed: false,
          message: 'You are not able to create multiple accounts',
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // New IP and device, allow signup
    console.log('Check passed - IP:', clientIp, 'Device:', deviceFingerprint);
    return new Response(
      JSON.stringify({
        allowed: true,
        ip_address: clientIp,
        device_fingerprint: deviceFingerprint,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error in check-signup-ip:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({
        error: errorMessage,
        allowed: true, // Allow signup on error to not block legitimate users
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});