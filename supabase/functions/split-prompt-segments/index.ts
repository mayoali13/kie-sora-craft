import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { prompt, targetDuration } = await req.json();
    
    console.log(`Analyzing script for ${targetDuration} seconds of video`);
    
    // Calculate number of segments (each segment = 10 seconds)
    const segmentsNeeded = Math.ceil(targetDuration / 10);
    
    // Use AI to analyze the script and split it into ideal scenes
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }
    
    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'system',
            content: `You are a professional video script analyzer. Your job is to analyze user scripts and break them down into ideal scenes for video generation. Each scene should be a distinct visual moment that flows naturally into the next.`
          },
          {
            role: 'user',
            content: `Analyze this script and split it into exactly ${segmentsNeeded} ideal scenes for a ${targetDuration} second video (${segmentsNeeded} segments of 10 seconds each). Each scene should be a clear, descriptive prompt that captures a specific visual moment or action.

Script: "${prompt}"

Create ${segmentsNeeded} scenes that tell this story visually.`
          }
        ],
        tools: [
          {
            type: 'function',
            function: {
              name: 'split_into_scenes',
              description: `Split the script into exactly ${segmentsNeeded} visual scenes`,
              parameters: {
                type: 'object',
                properties: {
                  scenes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        description: {
                          type: 'string',
                          description: 'A clear, detailed visual description of what happens in this scene'
                        },
                        order: {
                          type: 'number',
                          description: 'The order of this scene (1-based)'
                        }
                      },
                      required: ['description', 'order']
                    },
                    minItems: segmentsNeeded,
                    maxItems: segmentsNeeded
                  },
                  analysis: {
                    type: 'string',
                    description: 'Brief explanation of how the script was split'
                  }
                },
                required: ['scenes', 'analysis']
              }
            }
          }
        ],
        tool_choice: { type: 'function', function: { name: 'split_into_scenes' } }
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error('AI API error:', aiResponse.status, errorText);
      throw new Error(`AI analysis failed: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    console.log('AI response:', JSON.stringify(aiData, null, 2));
    
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
      throw new Error('No tool call in AI response');
    }
    
    const result = JSON.parse(toolCall.function.arguments);
    const scenes = result.scenes.sort((a: any, b: any) => a.order - b.order);
    const segments = scenes.map((scene: any) => scene.description);
    
    console.log(`AI Analysis: ${result.analysis}`);
    console.log(`Created ${segments.length} ideal scenes based on script analysis`);
    
    return new Response(
      JSON.stringify({ 
        segments,
        analysis: result.analysis
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error splitting prompt:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
