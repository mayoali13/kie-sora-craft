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

    const { taskId, videoUrls, projectName: customProjectName } = await req.json();
    
    let segmentUrls: string[];
    let userId = user.id;
    let projectName: string;
    let taskToUpdate: string | null = null;
    
    // Handle two modes: combining task segments OR combining user-selected videos
    if (taskId) {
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
      
      segmentUrls = task.segment_urls as string[];
      userId = task.user_id;
      projectName = task.project_name || 'Untitled Project';
      taskToUpdate = taskId;
      
      if (!segmentUrls || segmentUrls.length === 0) {
        throw new Error('No segments to combine');
      }
      
      console.log(`Task has ${segmentUrls.length} segments ready to combine`);
    } else if (videoUrls && Array.isArray(videoUrls)) {
      console.log(`Combining ${videoUrls.length} user-selected videos`);
      
      if (videoUrls.length < 2) {
        throw new Error('Need at least 2 videos to combine');
      }
      
      segmentUrls = videoUrls;
      projectName = customProjectName || `Combined Video ${new Date().toLocaleDateString()}`;
    } else {
      throw new Error('Either taskId or videoUrls array must be provided');
    }
    
    // Create organized folder structure: {user_id}/videos/{project_name}/
    // This matches the RLS policy which expects user_id as the first folder
    const sanitizedProjectName = projectName.replace(/[^a-zA-Z0-9_-]/g, '_');
    const basePath = `${userId}/videos/${sanitizedProjectName}`;
    const segmentsPath = basePath;
    
    // Store all video URLs for sequential playback
    // Note: True MP4 merging requires FFmpeg which isn't available in Edge Functions
    // Sequential playback provides continuous viewing experience
    console.log(`Preparing ${segmentUrls.length} videos for sequential playback`);
    
    // Create a task record with all video URLs for sequential playback
    const { data: newTask, error: createError } = await supabase
      .from('generation_tasks')
      .insert({
        user_id: userId,
        prompt: `Combined from ${segmentUrls.length} videos`,
        project_name: projectName,
        generation_type: 'combined',
        state: 'success',
        result_urls: segmentUrls,  // All video URLs for sequential playback
        segment_urls: segmentUrls,  // Store segments for reference
        aspect_ratio: 'landscape',
        n_frames: `${segmentUrls.length * 10}`,  // Total duration estimate
        remove_watermark: true,
        is_long_video: true,
        total_segments: segmentUrls.length,
        completed_segments: segmentUrls.length,
        task_id: `combined_${Date.now()}`,
        complete_time: new Date().toISOString()
      })
      .select()
      .single();
    
    if (createError) {
      console.error('Error creating combined task record:', createError);
      throw createError;
    }
    
    console.log(`Sequential playback task created with ${segmentUrls.length} videos`);
    
    return new Response(
      JSON.stringify({ 
        success: true,
        taskId: newTask.id,
        videoUrls: segmentUrls,
        totalSegments: segmentUrls.length,
        message: `${segmentUrls.length} videos ready for sequential playback`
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
