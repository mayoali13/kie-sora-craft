import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { Plus, Play, Download, Trash2, CheckCircle2, Loader2, Film } from 'lucide-react';

interface Scene {
  id: string;
  scene_number: number;
  prompt: string;
  video_url: string | null;
  state: string;
  duration: string | null;
  created_at: string;
}

interface Project {
  id: string;
  project_name: string;
  aspect_ratio: string;
  created_at: string;
}

interface ProjectViewProps {
  projectId: string | null;
  onBack: () => void;
}

export function ProjectView({ projectId, onBack }: ProjectViewProps) {
  const [project, setProject] = useState<Project | null>(null);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [loading, setLoading] = useState(true);
  const [newPrompt, setNewPrompt] = useState('');
  const [isAddingScene, setIsAddingScene] = useState(false);
  const [isMerging, setIsMerging] = useState(false);

  useEffect(() => {
    if (projectId) {
      fetchProjectData();
      setupRealtimeSubscription();
    }
  }, [projectId]);

  const setupRealtimeSubscription = () => {
    const channel = supabase
      .channel('scenes-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'scenes',
          filter: `project_id=eq.${projectId}`
        },
        () => {
          fetchProjectData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const fetchProjectData = async () => {
    try {
      const { data: projectData, error: projectError } = await supabase
        .from('projects')
        .select('*')
        .eq('id', projectId)
        .single();

      if (projectError) throw projectError;
      setProject(projectData);

      const { data: scenesData, error: scenesError } = await supabase
        .from('scenes')
        .select('*')
        .eq('project_id', projectId)
        .order('scene_number', { ascending: true });

      if (scenesError) throw scenesError;
      setScenes(scenesData || []);
    } catch (error) {
      console.error('Error fetching project:', error);
      toast.error('Failed to load project');
    } finally {
      setLoading(false);
    }
  };

  const handleAddScene = async () => {
    if (!newPrompt.trim()) {
      toast.error('Please enter a prompt');
      return;
    }

    setIsAddingScene(true);
    try {
      const { error } = await supabase.functions.invoke('create-scene', {
        body: {
          projectId,
          prompt: newPrompt,
          aspectRatio: project?.aspect_ratio,
          generationType: 'text',
          nFrames: '10',
          removeWatermark: true
        }
      });

      if (error) throw error;

      toast.success('Scene added! Generating video...');
      setNewPrompt('');
      fetchProjectData();
    } catch (error) {
      console.error('Error adding scene:', error);
      toast.error('Failed to add scene');
    } finally {
      setIsAddingScene(false);
    }
  };

  const handleDeleteScene = async (sceneId: string) => {
    try {
      const { error } = await supabase
        .from('scenes')
        .delete()
        .eq('id', sceneId);

      if (error) throw error;
      toast.success('Scene deleted');
      fetchProjectData();
    } catch (error) {
      console.error('Error deleting scene:', error);
      toast.error('Failed to delete scene');
    }
  };

  const handleMergeScenes = async () => {
    const allReady = scenes.every(s => s.state === 'success' && s.video_url);
    if (!allReady) {
      toast.error('Please wait for all scenes to complete');
      return;
    }

    if (scenes.length < 2) {
      toast.error('Need at least 2 scenes to merge');
      return;
    }

    setIsMerging(true);
    try {
      const { data, error } = await supabase.functions.invoke('merge-project-scenes', {
        body: { projectId }
      });

      if (error) throw error;

      toast.success('Project merged successfully!');
      console.log('Merged video URL:', data.mergedUrl);
    } catch (error) {
      console.error('Error merging scenes:', error);
      toast.error('Failed to merge scenes');
    } finally {
      setIsMerging(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!project) {
    return <div>Project not found</div>;
  }

  const allReady = scenes.every(s => s.state === 'success' && s.video_url);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <Button variant="ghost" onClick={onBack} className="mb-2">
            ← Back to Projects
          </Button>
          <h2 className="text-3xl font-bold">{project.project_name}</h2>
          <p className="text-muted-foreground">
            {scenes.length} scene{scenes.length !== 1 ? 's' : ''}
          </p>
        </div>
        {scenes.length >= 2 && (
          <Button
            onClick={handleMergeScenes}
            disabled={!allReady || isMerging}
            size="lg"
            className="gap-2"
          >
            {isMerging ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Merging...
              </>
            ) : (
              <>
                <Film className="h-5 w-5" />
                Merge Final Video
              </>
            )}
          </Button>
        )}
      </div>

      {/* Scenes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {scenes.map((scene) => (
          <Card key={scene.id} className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <Badge variant="outline">Scene {scene.scene_number}</Badge>
              <div className="flex gap-2">
                {scene.state === 'success' ? (
                  <Badge className="bg-green-500 hover:bg-green-600">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Ready
                  </Badge>
                ) : scene.state === 'generating' ? (
                  <Badge variant="secondary">
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                    Generating
                  </Badge>
                ) : (
                  <Badge variant="destructive">Failed</Badge>
                )}
              </div>
            </div>

            {scene.video_url && (
              <video
                src={scene.video_url}
                controls
                className="w-full rounded-md"
                preload="metadata"
              />
            )}

            <p className="text-sm text-muted-foreground line-clamp-2">{scene.prompt}</p>

            <div className="flex gap-2">
              {scene.video_url && (
                <>
                  <Button variant="outline" size="sm" className="flex-1" asChild>
                    <a href={scene.video_url} target="_blank" rel="noopener noreferrer">
                      <Play className="h-4 w-4 mr-1" />
                      Play
                    </a>
                  </Button>
                  <Button variant="outline" size="sm" className="flex-1" asChild>
                    <a href={scene.video_url} download>
                      <Download className="h-4 w-4 mr-1" />
                      Download
                    </a>
                  </Button>
                </>
              )}
              <Button
                variant="destructive"
                size="sm"
                onClick={() => handleDeleteScene(scene.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        ))}

        {/* Add Scene Card */}
        <Card className="p-4 space-y-3 border-dashed">
          <h3 className="font-semibold flex items-center gap-2">
            <Plus className="h-5 w-5" />
            Add New Scene
          </h3>
          <Textarea
            placeholder="Describe the next scene..."
            value={newPrompt}
            onChange={(e) => setNewPrompt(e.target.value)}
            rows={4}
          />
          <Button
            onClick={handleAddScene}
            disabled={isAddingScene || !newPrompt.trim()}
            className="w-full"
          >
            {isAddingScene ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Adding Scene...
              </>
            ) : (
              <>
                <Plus className="h-4 w-4 mr-2" />
                Add Scene
              </>
            )}
          </Button>
        </Card>
      </div>
    </div>
  );
}
