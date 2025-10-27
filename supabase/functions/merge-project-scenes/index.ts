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

    const { projectId } = await req.json();

    if (!projectId) {
      throw new Error('Project ID is required');
    }

    // Fetch project details
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .eq('user_id', user.id)
      .single();

    if (projectError || !project) {
      throw new Error('Project not found');
    }

    // Fetch all scenes for this project ordered by scene_number
    const { data: scenes, error: scenesError } = await supabase
      .from('scenes')
      .select('*')
      .eq('project_id', projectId)
      .order('scene_number', { ascending: true });

    if (scenesError || !scenes || scenes.length === 0) {
      throw new Error('No scenes found for this project');
    }

    // Check if all scenes are successfully generated
    const allSuccess = scenes.every(scene => scene.state === 'success' && scene.video_url);
    if (!allSuccess) {
      throw new Error('Not all scenes are ready. Please wait for all scenes to complete.');
    }

    // Extract video URLs
    const videoUrls = scenes.map(scene => scene.video_url).filter(Boolean);

    if (videoUrls.length < 2) {
      throw new Error('Need at least 2 scenes to merge');
    }

    // Call the combine-video-segments function
    const { data: combineData, error: combineError } = await supabase.functions.invoke('combine-video-segments', {
      body: {
        videoUrls,
        projectName: project.project_name
      }
    });

    if (combineError || !combineData?.mergedUrl) {
      console.error('Error combining videos:', combineError);
      throw new Error('Failed to merge video scenes');
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        mergedUrl: combineData.mergedUrl,
        message: `Successfully merged ${videoUrls.length} scenes`
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in merge-project-scenes function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
