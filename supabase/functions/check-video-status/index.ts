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

    console.log('Environment check - SUPABASE_URL:', Deno.env.get('SUPABASE_URL') ? 'present' : 'missing');
    console.log('Environment check - SUPABASE_ANON_KEY:', Deno.env.get('SUPABASE_ANON_KEY') ? 'present' : 'missing');
    console.log('Environment check - SUPABASE_PUBLISHABLE_KEY:', Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ? 'present' : 'missing');

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('SUPABASE_PUBLISHABLE_KEY');
    
    if (!supabaseUrl || !supabaseKey) {
      throw new Error(`Missing Supabase credentials: URL=${!!supabaseUrl}, Key=${!!supabaseKey}`);
    }

    const supabaseClient = createClient(
      supabaseUrl,
      supabaseKey,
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
    console.log('KIE.ai API response:', JSON.stringify(result, null, 2));

    if (result.code !== 200 || !result.data) {
      throw new Error('Invalid response from KIE.ai API');
    }

    const taskData = result.data;
    console.log('Task data:', JSON.stringify(taskData, null, 2));
    
    const updateData: any = {
      state: taskData.state,
    };

    if (taskData.state === 'success' && taskData.resultJson) {
      try {
        console.log('Parsing resultJson:', taskData.resultJson);
        const resultJson = JSON.parse(taskData.resultJson);
        console.log('Parsed resultJson:', JSON.stringify(resultJson, null, 2));
        updateData.result_urls = resultJson.resultUrls || [];
        updateData.cost_time = taskData.costTime;
        updateData.complete_time = new Date(taskData.completeTime).toISOString();
        
        // Check if this is a long video segment
        const { data: taskInfo } = await supabaseClient
          .from('generation_tasks')
          .select('is_long_video, total_segments, completed_segments, segment_urls, id')
          .eq('task_id', taskId)
          .single();
        
        if (taskInfo?.is_long_video && taskInfo.total_segments) {
          const newCompletedSegments = (taskInfo.completed_segments || 0) + 1;
          const segmentUrls = taskInfo.segment_urls || [];
          segmentUrls.push(...(resultJson.resultUrls || []));
          
          updateData.completed_segments = newCompletedSegments;
          updateData.segment_urls = segmentUrls;
          
          console.log(`Long video progress: ${newCompletedSegments}/${taskInfo.total_segments}`);
          
          // If all segments are complete, trigger merge
          if (newCompletedSegments >= taskInfo.total_segments) {
            console.log('All segments complete! Triggering merge...');
            
            // Call combine-video-segments function
            try {
              const combineResponse = await supabaseClient.functions.invoke('combine-video-segments', {
                body: { taskId: taskInfo.id }
              });
              
              if (combineResponse.error) {
                console.error('Error combining segments:', combineResponse.error);
              } else {
                console.log('Segments combined successfully');
              }
            } catch (combineError) {
              console.error('Failed to invoke combine function:', combineError);
            }
          }
        }
      } catch (e) {
        console.error('Error parsing result JSON:', e);
      }
    }

    if (taskData.state === 'fail') {
      updateData.fail_code = taskData.failCode;
      updateData.fail_msg = taskData.failMsg;
    }

    console.log('Update data to send:', JSON.stringify(updateData, null, 2));

    const { data: updateResult, error: updateError } = await supabaseClient
      .from('generation_tasks')
      .update(updateData)
      .eq('task_id', taskId)
      .eq('user_id', user.id)
      .select();

    if (updateError) {
      console.error('Database update error:', updateError);
      throw new Error(`Database update failed: ${updateError.message}`);
    }

    console.log('Database update result:', JSON.stringify(updateResult, null, 2));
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
