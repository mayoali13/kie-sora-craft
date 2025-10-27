import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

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
      throw new Error('No authorization header');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    const { taskId } = await req.json();
    
    console.log(`Combining video segments for task: ${taskId}`);
    
    // Fetch the task with all segments
    const { data: task, error: taskError } = await supabase
      .from('generation_tasks')
      .select('*')
      .eq('id', taskId)
      .single();
    
    if (taskError || !task) {
      throw new Error('Task not found');
    }
    
    const segmentUrls = task.segment_urls as string[];
    
    if (!segmentUrls || segmentUrls.length === 0) {
      throw new Error('No segments to combine');
    }
    
    // For now, return all segment URLs as the "combined" video
    // In production, you would use a video processing service like FFmpeg
    // to actually merge the video files
    console.log(`Task has ${segmentUrls.length} segments ready to combine`);
    
    // Update task with combined result
    const { error: updateError } = await supabase
      .from('generation_tasks')
      .update({
        state: 'success',
        result_urls: segmentUrls,
        complete_time: new Date().toISOString()
      })
      .eq('id', taskId);
    
    if (updateError) {
      throw updateError;
    }
    
    return new Response(
      JSON.stringify({ 
        success: true,
        segmentUrls,
        message: 'All segments generated successfully'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error combining segments:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
