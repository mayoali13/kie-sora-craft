import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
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
      throw new Error('Missing authorization header');
    }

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

    // Validate request body with Zod
    const requestSchema = z.object({
      generation_type: z.enum(['text', 'image']).default('text'),
      prompt: z.string().min(1).max(5000).trim().optional(),
      source_image_url: z.string().url().optional(),
      aspect_ratio: z.enum(['landscape', 'portrait', 'square']).default('landscape'),
      n_frames: z.string().regex(/^\d+$/).default('10'),
      remove_watermark: z.boolean().default(true),
      project_name: z.string().max(255).default('Untitled Project'),
      is_long_video: z.boolean().default(false),
      target_duration: z.number().positive().optional()
    });

    const validatedBody = requestSchema.parse(await req.json());
    const { generation_type, prompt, source_image_url, aspect_ratio, n_frames, remove_watermark, project_name, is_long_video, target_duration } = validatedBody;

    if (generation_type === 'text' && !prompt) {
      throw new Error('Prompt is required for text-to-video generation');
    }

    if (generation_type === 'image' && !source_image_url) {
      throw new Error('Image URL is required for image-to-video generation');
    }

    console.log('Creating video generation task for user:', user.id);

    // Check and deduct coins (1 coin per video generation)
    const { data: profileData, error: profileError } = await supabaseClient
      .from('profiles')
      .select('coins')
      .eq('id', user.id)
      .single();

    if (profileError) {
      console.error('Error fetching profile:', profileError);
      throw new Error('Failed to fetch user profile');
    }

    const currentCoins = profileData?.coins || 0;
    if (currentCoins < 1) {
      throw new Error('Insufficient coins. You need at least 1 coin to generate a video.');
    }

    // Deduct 1 coin
    const { data: deductResult, error: deductError } = await supabaseClient
      .rpc('deduct_coins', { user_id_param: user.id, amount: 1 });

    if (deductError || !deductResult) {
      console.error('Error deducting coins:', deductError);
      throw new Error('Failed to deduct coins');
    }

    console.log('Coins deducted successfully. Remaining coins:', currentCoins - 1);

    const kieApiKey = Deno.env.get('KIE_AI_API_KEY');
    if (!kieApiKey) {
      throw new Error('KIE_AI_API_KEY not configured');
    }

    // Choose the appropriate model based on generation type
    const model = generation_type === 'image' ? 'sora-2-image-to-video' : 'sora-2-text-to-video';
    
    // Build input based on generation type
    const input: any = {
      aspect_ratio: aspect_ratio || 'landscape',
      n_frames: n_frames || '10',
      remove_watermark: remove_watermark !== false,
    };

    if (generation_type === 'image') {
      if (!source_image_url) {
        throw new Error('Image URL is required for image-to-video generation');
      }
      // Get public URL for image
      const { data: urlData } = supabaseClient.storage
        .from('video-source-images')
        .getPublicUrl(source_image_url.split('/video-source-images/')[1]);

      // KIE.ai expects image_urls as an array, not image_url as a string
      input.image_urls = [urlData.publicUrl];
      if (prompt) {
        input.prompt = prompt;
      }
      console.log('Image-to-video input:', JSON.stringify(input, null, 2));
    } else {
      input.prompt = prompt;
      console.log('Text-to-video input:', JSON.stringify(input, null, 2));
    }

    console.log('Calling KIE.ai API with model:', model);
    
    let kieResponse;
    try {
      const response = await fetch('https://api.kie.ai/api/v1/jobs/createTask', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${kieApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          input,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('KIE.ai API HTTP error:', response.status, errorText);
        
        // Refund coin since API call failed
        await supabaseClient.rpc('add_coins', { user_id_param: user.id, amount: 1 });
        console.log('Coin refunded due to API error');
        
        throw new Error('Video generation service is temporarily unavailable. Please try again.');
      }

      const result = await response.json();
      console.log('KIE.ai API response:', JSON.stringify(result, null, 2));
      
      if (result.code !== 200) {
        console.error('Invalid KIE.ai response:', result);
        
        // Refund coin since API returned error
        await supabaseClient.rpc('add_coins', { user_id_param: user.id, amount: 1 });
        console.log('Coin refunded due to API error response');
        
        // Provide user-friendly error message
        let errorMsg = result.msg || 'Unknown error';
        // Replace OpenAI with MayoGenAI in error messages
        errorMsg = errorMsg.replace(/OpenAI/gi, 'MayoGenAI');
        if (result.code === 402) {
          errorMsg = 'KIE.ai account has insufficient credits. Please top up your KIE.ai account.';
        }
        throw new Error(errorMsg);
      }
      
      if (!result.data?.taskId) {
        await supabaseClient.rpc('add_coins', { user_id_param: user.id, amount: 1 });
        console.log('Coin refunded - no taskId in response');
        throw new Error('Invalid response from KIE.ai API: No task ID returned');
      }
      
      kieResponse = result;
    } catch (error) {
      // If we haven't refunded yet, do it now
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (!errorMessage.includes('refunded')) {
        await supabaseClient.rpc('add_coins', { user_id_param: user.id, amount: 1 });
        console.log('Coin refunded due to exception');
      }
      throw error;
    }

    const { data: taskData, error: insertError } = await supabaseClient
      .from('generation_tasks')
      .insert({
        user_id: user.id,
        task_id: kieResponse.data.taskId,
        generation_type: generation_type || 'text',
        prompt: prompt || null,
        source_image_url: source_image_url || null,
        aspect_ratio: aspect_ratio || 'landscape',
        n_frames: n_frames || '10',
        remove_watermark: remove_watermark !== false,
        project_name: project_name || 'Untitled Project',
        is_long_video: is_long_video || false,
        total_segments: is_long_video ? Math.ceil((target_duration || 10) / 10) : null,
        state: 'waiting',
      })
      .select()
      .single();

    if (insertError) {
      console.error('Database insert error:', insertError);
      // Refund coin if database insert fails
      await supabaseClient.rpc('add_coins', { user_id_param: user.id, amount: 1 });
      console.log('Coin refunded due to database error');
      throw new Error('Failed to save task to database');
    }

    console.log('Task created successfully:', kieResponse.data.taskId);

    return new Response(
      JSON.stringify({ success: true, taskId: kieResponse.data.taskId, dbId: taskData.id }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in create-video-task:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
