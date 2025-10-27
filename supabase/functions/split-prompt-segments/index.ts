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
    
    console.log(`Splitting prompt into segments for ${targetDuration} seconds`);
    
    // Calculate number of segments (each segment = 10 seconds)
    const segmentsNeeded = Math.ceil(targetDuration / 10);
    
    // Split the prompt into logical segments
    const sentences = prompt.match(/[^.!?]+[.!?]+/g) || [prompt];
    const segments = [];
    
    if (sentences.length >= segmentsNeeded) {
      // Distribute sentences evenly across segments
      const sentencesPerSegment = Math.ceil(sentences.length / segmentsNeeded);
      for (let i = 0; i < segmentsNeeded; i++) {
        const start = i * sentencesPerSegment;
        const end = Math.min((i + 1) * sentencesPerSegment, sentences.length);
        segments.push(sentences.slice(start, end).join(' ').trim());
      }
    } else {
      // If not enough sentences, expand each sentence into a segment
      for (let i = 0; i < segmentsNeeded; i++) {
        const sentenceIndex = i % sentences.length;
        segments.push(sentences[sentenceIndex].trim() + ` (Scene ${i + 1})`);
      }
    }
    
    console.log(`Created ${segments.length} segments`);
    
    return new Response(
      JSON.stringify({ segments }),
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
