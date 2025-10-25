import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('Missing authorization header');
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      throw new Error('Unauthorized');
    }

    const { taskId } = await req.json();

    if (!taskId) {
      throw new Error('Missing taskId');
    }

    console.log('Checking status for task:', taskId);

    const kieApiKey = Deno.env.get('KIE_AI_API_KEY');
    if (!kieApiKey) {
      throw new Error('KIE_AI_API_KEY not configured');
    }

    const response = await fetch(
      `https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${taskId}`,
      {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${kieApiKey}`,
        },
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('KIE.ai API error:', response.status, errorText);
      throw new Error(`Failed to check status: ${response.status}`);
    }

    const result = await response.json();

    if (result.code !== 200 || !result.data) {
      throw new Error('Invalid response from KIE.ai API');
    }

    const taskData = result.data;
    
    const updateData: any = {
      state: taskData.state,
    };

    if (taskData.state === 'success' && taskData.resultJson) {
      try {
        const resultJson = JSON.parse(taskData.resultJson);
        updateData.result_urls = resultJson.resultUrls || [];
        updateData.cost_time = taskData.costTime;
        updateData.complete_time = new Date(taskData.completeTime).toISOString();
      } catch (e) {
        console.error('Error parsing result JSON:', e);
      }
    }

    if (taskData.state === 'fail') {
      updateData.fail_code = taskData.failCode;
      updateData.fail_msg = taskData.failMsg;
    }

    const { error: updateError } = await supabaseClient
      .from('generation_tasks')
      .update(updateData)
      .eq('task_id', taskId)
      .eq('user_id', user.id);

    if (updateError) {
      console.error('Database update error:', updateError);
    }

    console.log('Task status updated:', taskData.state);

    return new Response(
      JSON.stringify({ success: true, data: taskData }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in check-video-status:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
