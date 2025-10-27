import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function downloadVideo(url: string): Promise<Uint8Array> {
  console.log(`Downloading video from: ${url}`);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to download video: ${url}`);
  return new Uint8Array(await response.arrayBuffer());
}

async function combineMP4Videos(videoUrls: string[]): Promise<Uint8Array> {
  console.log(`Downloading ${videoUrls.length} video segments...`);
  
  // Download all videos in parallel
  const videoBuffers = await Promise.all(videoUrls.map(url => downloadVideo(url)));
  
  console.log('Concatenating video segments...');
  
  // Calculate total size
  const totalSize = videoBuffers.reduce((sum, buffer) => sum + buffer.length, 0);
  const combined = new Uint8Array(totalSize);
  
  // Concatenate all buffers
  let offset = 0;
  for (const buffer of videoBuffers) {
    combined.set(buffer, offset);
    offset += buffer.length;
  }
  
  console.log(`Combined video size: ${(totalSize / 1024 / 1024).toFixed(2)} MB`);
  return combined;
}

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
    
    // Combine the videos
    console.log(`Combining ${segmentUrls.length} video segments...`);
    const combinedVideo = await combineMP4Videos(segmentUrls);
    
    // Upload combined video to storage
    const fileName = `${basePath}/combined_${Date.now()}.mp4`;
    console.log(`Uploading combined video to: ${fileName}`);
    
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('video-source-images')
      .upload(fileName, combinedVideo, {
        contentType: 'video/mp4',
        upsert: false
      });

    if (uploadError) {
      console.error('Upload error:', uploadError);
      throw uploadError;
    }

    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from('video-source-images')
      .getPublicUrl(fileName);

    console.log(`Combined video uploaded successfully: ${publicUrl}`);
    
    // Create a task record with the combined video URL
    const { data: newTask, error: createError } = await supabase
      .from('generation_tasks')
      .insert({
        user_id: userId,
        prompt: `Combined from ${segmentUrls.length} videos`,
        project_name: projectName,
        generation_type: 'combined',
        state: 'success',
        result_urls: [publicUrl],  // Single combined video URL
        segment_urls: segmentUrls,  // Store original segments for reference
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
    
    console.log(`Combined video task created successfully`);
    
    return new Response(
      JSON.stringify({ 
        success: true,
        taskId: newTask.id,
        videoUrl: publicUrl,
        totalSegments: segmentUrls.length,
        message: `${segmentUrls.length} videos combined successfully into a single file`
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
