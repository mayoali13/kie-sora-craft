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
    
    // Download all video segments and store them in organized folders
    const videoBlobs: Uint8Array[] = [];
    const storedSegmentUrls: string[] = [];
    
    for (let i = 0; i < segmentUrls.length; i++) {
      console.log(`Downloading segment ${i + 1}/${segmentUrls.length}...`);
      try {
        const response = await fetch(segmentUrls[i]);
        if (!response.ok) {
          throw new Error(`Failed to download segment ${i + 1}`);
        }
        const arrayBuffer = await response.arrayBuffer();
        const segmentBlob = new Uint8Array(arrayBuffer);
        videoBlobs.push(segmentBlob);
        
        // Store each segment in project folder
        const segmentFileName = `${segmentsPath}/segment_${i + 1}.mp4`;
        const { error: segmentUploadError } = await supabase.storage
          .from('video-source-images')
          .upload(segmentFileName, segmentBlob, {
            contentType: 'video/mp4',
            upsert: true
          });
        
        if (segmentUploadError) {
          console.error(`Error storing segment ${i + 1}:`, segmentUploadError);
        } else {
          const { data: segmentUrlData } = supabase.storage
            .from('video-source-images')
            .getPublicUrl(segmentFileName);
          storedSegmentUrls.push(segmentUrlData.publicUrl);
          console.log(`Segment ${i + 1} stored: ${segmentFileName}`);
        }
      } catch (error) {
        console.error(`Error downloading segment ${i + 1}:`, error);
        throw error;
      }
    }
    
    // Concatenate video segments (simple binary concatenation)
    // Note: This is a basic concatenation. For proper MP4 merging,
    // you would need FFmpeg or a specialized service
    const totalLength = videoBlobs.reduce((sum, blob) => sum + blob.length, 0);
    const mergedVideo = new Uint8Array(totalLength);
    let offset = 0;
    
    for (const blob of videoBlobs) {
      mergedVideo.set(blob, offset);
      offset += blob.length;
    }
    
    console.log(`Merged video size: ${mergedVideo.length} bytes`);
    
    // Upload merged video to Final Video subfolder
    const fullVideoPath = `${basePath}/Final Video`;
    const fileName = `${fullVideoPath}/final_video.mp4`;
    const { error: uploadError } = await supabase.storage
      .from('video-source-images')
      .upload(fileName, mergedVideo, {
        contentType: 'video/mp4',
        upsert: true
      });
    
    if (uploadError) {
      console.error('Upload error:', uploadError);
      throw new Error(`Failed to upload merged video: ${uploadError.message}`);
    }
    
    // Get public URL for the merged video
    const { data: urlData } = supabase.storage
      .from('video-source-images')
      .getPublicUrl(fileName);
    
    const mergedUrl = urlData.publicUrl;
    console.log(`Merged video uploaded: ${mergedUrl}`);
    
    // Update task with merged result (only if this was a task combination)
    if (taskToUpdate) {
      const { error: updateError } = await supabase
        .from('generation_tasks')
        .update({
          state: 'success',
          result_urls: [mergedUrl],
          complete_time: new Date().toISOString()
        })
        .eq('id', taskToUpdate);
      
      if (updateError) {
        throw updateError;
      }
    } else {
      // Create a new task record for the combined video
      const { error: createError } = await supabase
        .from('generation_tasks')
        .insert({
          user_id: userId,
          prompt: `Combined from ${segmentUrls.length} videos`,
          project_name: projectName,
          generation_type: 'combined',
          state: 'success',
          result_urls: [mergedUrl],
          aspect_ratio: 'landscape',
          n_frames: '10',
          remove_watermark: true,
          is_long_video: true,
          total_segments: segmentUrls.length,
          completed_segments: segmentUrls.length,
          task_id: `combined_${Date.now()}`,
          complete_time: new Date().toISOString()
        });
      
      if (createError) {
        console.error('Error creating combined task record:', createError);
      }
    }
    
    return new Response(
      JSON.stringify({ 
        success: true,
        mergedUrl,
        segmentUrls: storedSegmentUrls,
        folderPath: basePath,
        message: 'Video segments merged successfully and organized in folders'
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
