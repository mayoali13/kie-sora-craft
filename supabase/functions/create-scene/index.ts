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
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    // Validate request body
    const requestSchema = z.object({
      projectId: z.string().uuid().optional(),
      projectName: z.string().max(255).optional(),
      prompt: z.string().min(1).max(5000).trim(),
      aspectRatio: z.enum(['landscape', 'portrait', 'square']).default('landscape'),
      generationType: z.enum(['text', 'image']).default('text'),
      sourceImageUrl: z.string().url().optional(),
      nFrames: z.string().regex(/^\d+$/).default('10'),
      removeWatermark: z.boolean().default(true)
    });

    const { 
      projectId,
      projectName,
      prompt,
      aspectRatio,
      generationType,
      sourceImageUrl,
      nFrames,
      removeWatermark 
    } = requestSchema.parse(await req.json());

    let currentProjectId = projectId;

    // If no projectId provided, create a new project
    if (!currentProjectId) {
      const timestamp = new Date().toISOString().split('T')[0].replace(/-/g, '');
      const defaultProjectName = projectName || `Project ${timestamp}`;

      const { data: newProject, error: projectError } = await supabase
        .from('projects')
        .insert({
          user_id: user.id,
          project_name: defaultProjectName,
          aspect_ratio: aspectRatio || 'landscape'
        })
        .select()
        .single();

      if (projectError) {
        console.error('Error creating project:', projectError);
        throw new Error('Failed to create project');
      }

      currentProjectId = newProject.id;
    }

    // Get the next scene number for this project
    const { data: existingScenes, error: scenesError } = await supabase
      .from('scenes')
      .select('scene_number')
      .eq('project_id', currentProjectId)
      .order('scene_number', { ascending: false })
      .limit(1);

    if (scenesError) {
      console.error('Error fetching scenes:', scenesError);
      throw new Error('Failed to fetch scenes');
    }

    const nextSceneNumber = existingScenes && existingScenes.length > 0 
      ? existingScenes[0].scene_number + 1 
      : 1;

    // Create a generation task via the existing create-video-task function
    const { data: taskData, error: taskError } = await supabase.functions.invoke('create-video-task', {
      body: {
        generation_type: generationType || 'text',
        prompt,
        source_image_url: sourceImageUrl,
        aspect_ratio: aspectRatio || 'landscape',
        n_frames: nFrames || '10',
        remove_watermark: removeWatermark !== false
      }
    });

    if (taskError || !taskData?.task_id) {
      console.error('Error creating video task:', taskError);
      throw new Error('Failed to create video generation task');
    }

    // Create a scene record
    const { data: scene, error: sceneInsertError } = await supabase
      .from('scenes')
      .insert({
        project_id: currentProjectId,
        scene_number: nextSceneNumber,
        prompt,
        state: 'generating',
        generation_task_id: taskData.id,
        duration: `${nFrames || 10}s`
      })
      .select()
      .single();

    if (sceneInsertError) {
      console.error('Error creating scene:', sceneInsertError);
      throw new Error('Failed to create scene record');
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        projectId: currentProjectId,
        sceneId: scene.id,
        sceneNumber: nextSceneNumber,
        taskId: taskData.task_id
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in create-scene function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
