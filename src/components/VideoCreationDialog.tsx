import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

interface VideoCreationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function VideoCreationDialog({ open, onOpenChange }: VideoCreationDialogProps) {
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState('landscape');
  const [nFrames, setNFrames] = useState('10');
  const [generating, setGenerating] = useState(false);

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast.error('Please enter a prompt');
      return;
    }

    setGenerating(true);
    try {
      const { error } = await supabase.functions.invoke('create-video-task', {
        body: {
          generation_type: 'text',
          prompt: prompt,
          aspect_ratio: aspectRatio,
          n_frames: nFrames,
          remove_watermark: true,
          project_name: 'Chat Video',
        },
      });

      if (error) throw error;

      toast.success('Video generation started! Check your library.');
      setPrompt('');
      onOpenChange(false);
    } catch (error: any) {
      toast.error(error.message || 'Failed to start generation');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create Video</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Video Prompt</Label>
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe your video..."
              className="min-h-[120px] mt-2"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Aspect Ratio</Label>
              <Select value={aspectRatio} onValueChange={setAspectRatio}>
                <SelectTrigger className="mt-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="landscape">Landscape (16:9)</SelectItem>
                  <SelectItem value="portrait">Portrait (9:16)</SelectItem>
                  <SelectItem value="square">Square (1:1)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Duration</Label>
              <Select value={nFrames} onValueChange={setNFrames}>
                <SelectTrigger className="mt-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">5 seconds</SelectItem>
                  <SelectItem value="20">10 seconds</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button 
            onClick={handleGenerate} 
            disabled={generating || !prompt.trim()}
            className="w-full"
          >
            {generating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Generate Video
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
