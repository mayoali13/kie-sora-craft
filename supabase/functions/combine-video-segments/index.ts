import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';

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
    const falApiKey = Deno.env.get('FAL_AI_API_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    // Validate request body
    const requestSchema = z.object({
      taskId: z.string().uuid().optional(),
      videoUrls: z.array(z.string().url()).min(2).optional(),
      projectName: z.string().max(255).optional()
    }).refine(data => data.taskId || data.videoUrls, {
      message: 'Either taskId or videoUrls must be provided'
    });

    const { taskId, videoUrls, projectName: customProjectName } = requestSchema.parse(await req.json());
    
    let segmentUrls: string[];
    let userId = user.id;
    let projectName: string;
    let taskToUpdate: string | null = null;
    
    // Handle two modes: combining task segments OR combining user-selected videos
    if (taskId) {
      console.log(`Combining video segments for task: ${taskId}`);
      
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
    
    console.log(`Starting FFmpeg-based video merging using fal.ai for ${segmentUrls.length} videos`);
    
    // Use fal.ai FFmpeg API to merge videos
    const mergeResponse = await fetch('https://queue.fal.run/fal-ai/ffmpeg-api/merge-videos', {
      method: 'POST',
      headers: {
        'Authorization': `Key ${falApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        video_urls: segmentUrls
      })
    });
    
    if (!mergeResponse.ok) {
      const errorText = await mergeResponse.text();
      console.error('fal.ai merge error:', errorText);
      throw new Error('Video merging service is temporarily unavailable. Please try again.');
    }
    
    const mergeResult = await mergeResponse.json();
    console.log('fal.ai merge initiated:', mergeResult);
    
    // Get the request ID and poll for completion
    const requestId = mergeResult.request_id;
    
    // Poll for result (fal.ai processes async)
    let mergedVideoUrl: string | null = null;
    let attempts = 0;
    const maxAttempts = 60; // 5 minutes max
    
    while (attempts < maxAttempts && !mergedVideoUrl) {
      await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
      
      const statusResponse = await fetch(`https://queue.fal.run/fal-ai/ffmpeg-api/merge-videos/requests/${requestId}/status`, {
        headers: {
          'Authorization': `Key ${falApiKey}`
        }
      });
      
      if (statusResponse.ok) {
        const statusData = await statusResponse.json();
        console.log(`Merge status (attempt ${attempts + 1}):`, statusData.status);
        
        if (statusData.status === 'COMPLETED') {
          mergedVideoUrl = statusData.output?.video_url || statusData.output?.video?.url;
          break;
        } else if (statusData.status === 'FAILED') {
          throw new Error('Video merge failed on fal.ai');
        }
      }
      
      attempts++;
    }
    
    if (!mergedVideoUrl) {
      throw new Error('Video merge timed out - please try with fewer or shorter videos');
    }
    
    console.log(`Video merging complete: ${mergedVideoUrl}`);
    
    // Create a task record with the merged video
    const { data: newTask, error: createError } = await supabase
      .from('generation_tasks')
      .insert({
        user_id: userId,
        prompt: `Merged from ${segmentUrls.length} videos using FFmpeg`,
        project_name: projectName,
        generation_type: 'combined',
        state: 'success',
        result_urls: [mergedVideoUrl],  // Single merged video URL
        segment_urls: segmentUrls,  // Store original segments for reference
        aspect_ratio: 'landscape',
        n_frames: `${segmentUrls.length * 10}`,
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
    
    console.log(`Merged video task created successfully`);
    
    return new Response(
      JSON.stringify({ 
        success: true,
        taskId: newTask.id,
        videoUrl: mergedVideoUrl,
        totalSegments: segmentUrls.length,
        message: `${segmentUrls.length} videos merged into one using FFmpeg`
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
