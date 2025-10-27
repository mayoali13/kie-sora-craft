import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Cloudinary configuration
const CLOUDINARY_CLOUD_NAME = Deno.env.get('CLOUDINARY_CLOUD_NAME');
const CLOUDINARY_API_KEY = Deno.env.get('CLOUDINARY_API_KEY');
const CLOUDINARY_API_SECRET = Deno.env.get('CLOUDINARY_API_SECRET');

async function uploadToCloudinary(videoUrl: string, publicId: string): Promise<string> {
  console.log(`Uploading video to Cloudinary: ${publicId}`);
  
  const uploadUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/video/upload`;
  const timestamp = Math.floor(Date.now() / 1000).toString();
  
  // Create signature for upload - params must be sorted alphabetically
  const signatureString = `public_id=${publicId}&timestamp=${timestamp}${CLOUDINARY_API_SECRET}`;
  console.log('Signature string:', signatureString);
  
  const encoder = new TextEncoder();
  const data = encoder.encode(signatureString);
  const hashBuffer = await crypto.subtle.digest('SHA-1', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const signature = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  
  const formData = new FormData();
  formData.append('file', videoUrl);
  formData.append('public_id', publicId);
  formData.append('timestamp', timestamp);
  formData.append('api_key', CLOUDINARY_API_KEY!);
  formData.append('signature', signature);
  
  console.log('Uploading to Cloudinary with signature:', signature);
  
  const response = await fetch(uploadUrl, {
    method: 'POST',
    body: formData
  });
  
  if (!response.ok) {
    const error = await response.text();
    console.error('Cloudinary upload error:', error);
    throw new Error(`Cloudinary upload failed: ${error}`);
  }
  
  const result = await response.json();
  console.log(`Successfully uploaded to Cloudinary: ${result.public_id}`);
  return result.public_id;
}

async function concatenateVideos(publicIds: string[], outputPublicId: string): Promise<string> {
  console.log(`Concatenating ${publicIds.length} videos using Cloudinary...`);
  
  // Build concatenation transformation
  // Format: video:publicId1.mp4,video:publicId2.mp4,...
  const videoLayers = publicIds.slice(1).map(id => `video:${id}.mp4`).join(',');
  
  const uploadUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/video/upload`;
  const timestamp = Math.floor(Date.now() / 1000).toString();
  
  // Transformation to concatenate videos
  const transformation = `fl_splice,fl_layer_apply/${videoLayers}`;
  
  const signatureString = `public_id=${outputPublicId}&timestamp=${timestamp}&transformation=${transformation}${CLOUDINARY_API_SECRET}`;
  console.log('Concatenation signature string:', signatureString);
  
  const encoder = new TextEncoder();
  const data = encoder.encode(signatureString);
  const hashBuffer = await crypto.subtle.digest('SHA-1', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const signature = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  
  const formData = new FormData();
  formData.append('file', `video:${publicIds[0]}.mp4`);
  formData.append('public_id', outputPublicId);
  formData.append('transformation', transformation);
  formData.append('timestamp', timestamp);
  formData.append('api_key', CLOUDINARY_API_KEY!);
  formData.append('signature', signature);
  
  console.log('Concatenating videos with signature:', signature);
  
  const response = await fetch(uploadUrl, {
    method: 'POST',
    body: formData
  });
  
  if (!response.ok) {
    const error = await response.text();
    console.error('Cloudinary concatenation error:', error);
    throw new Error(`Cloudinary concatenation failed: ${error}`);
  }
  
  const result = await response.json();
  console.log(`Successfully concatenated videos: ${result.secure_url}`);
  return result.secure_url;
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
    
    console.log(`Starting FFmpeg-based video merging for ${segmentUrls.length} videos using Cloudinary`);
    
    // Upload all videos to Cloudinary
    const uploadedIds: string[] = [];
    const timestamp = Date.now();
    
    for (let i = 0; i < segmentUrls.length; i++) {
      const publicId = `video_segment_${timestamp}_${i}`;
      const cloudinaryId = await uploadToCloudinary(segmentUrls[i], publicId);
      uploadedIds.push(cloudinaryId);
    }
    
    console.log(`All videos uploaded to Cloudinary. Starting concatenation...`);
    
    // Concatenate videos using Cloudinary's FFmpeg-based transformation
    const outputPublicId = `combined_video_${timestamp}`;
    const mergedVideoUrl = await concatenateVideos(uploadedIds, outputPublicId);
    
    console.log(`Video merging complete: ${mergedVideoUrl}`);
    
    // Create a task record with the merged video
    const { data: newTask, error: createError } = await supabase
      .from('generation_tasks')
      .insert({
        user_id: userId,
        prompt: `Combined from ${segmentUrls.length} videos`,
        project_name: projectName,
        generation_type: 'combined',
        state: 'success',
        result_urls: [mergedVideoUrl],  // Single merged video URL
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
