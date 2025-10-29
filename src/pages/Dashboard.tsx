import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Video, LogOut, Loader2, Download, Coins, ImageIcon, Type, Sparkles, Crown, Shield, AlertCircle, CheckCircle2, Link2, FolderOpen, Play, MessageSquare } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { ProjectView } from '@/components/ProjectView';
import { ChatAssistant } from '@/components/ChatAssistant';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';


interface GenerationTask {
  id: string;
  prompt: string | null;
  aspect_ratio: string;
  n_frames: string;
  state: string;
  result_urls: string[] | null;
  fail_msg: string | null;
  created_at: string;
  task_id: string;
  is_long_video: boolean;
  total_segments: number | null;
  completed_segments: number | null;
  segment_urls: any;
  project_name: string | null;
  generation_type: string;
  user_id: string;
  complete_time: string | null;
  cost_time: number | null;
  fail_code: string | null;
  remove_watermark: boolean;
  source_image_url: string | null;
}

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  
  // Generation settings
  const [generationType, setGenerationType] = useState<'text' | 'image'>('text');
  const [prompt, setPrompt] = useState('');
  const [sourceImageUrl, setSourceImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [aspectRatio, setAspectRatio] = useState('landscape');
  const [nFrames, setNFrames] = useState('10');
  const [removeWatermark, setRemoveWatermark] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [isLongVideo, setIsLongVideo] = useState(false);
  const [targetDuration, setTargetDuration] = useState(20);
  
  // Data
  const [tasks, setTasks] = useState<GenerationTask[]>([]);
  const [coins, setCoins] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeTab, setActiveTab] = useState<'generate' | 'projects' | 'history' | 'combined'>('generate');
  const [userSupportsLongVideo, setUserSupportsLongVideo] = useState(false);
  
  // Video selection for combining
  const [selectedVideoIds, setSelectedVideoIds] = useState<string[]>([]);
  const [combining, setCombining] = useState(false);
  
  // Projects
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [showNoCoinDialog, setShowNoCoinDialog] = useState(false);
  
  // Chat assistant
  const [showChatDialog, setShowChatDialog] = useState(false);

  useEffect(() => {
    loadTasks();
    loadCoins();
    checkAdmin();
    fetchProjects();
    
    const interval = setInterval(() => {
      checkPendingTasks();
    }, 10000);
    
    return () => clearInterval(interval);
  }, []);

  const checkAdmin = async () => {
    try {
      const { data } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user?.id)
        .eq('role', 'admin')
        .maybeSingle();
      setIsAdmin(!!data);
    } catch (error) {
      console.error('Error checking admin:', error);
    }
  };

  const loadCoins = async () => {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('coins, plan_id, pricing_plans(supports_long_video)')
        .eq('id', user?.id)
        .single();
      setCoins(data?.coins || 0);
      setUserSupportsLongVideo(data?.pricing_plans?.supports_long_video || false);
    } catch (error) {
      console.error('Error loading coins:', error);
    }
  };

  const fetchProjects = async () => {
    try {
      const { data, error } = await supabase
        .from('projects')
        .select(`
          *,
          scenes(count)
        `)
        .order('updated_at', { ascending: false });

      if (error) throw error;
      setProjects(data || []);
    } catch (error) {
      console.error('Error fetching projects:', error);
    }
  };

  const loadTasks = async () => {
    try {
      const { data, error } = await supabase
        .from('generation_tasks')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setTasks(data || []);
    } catch (error) {
      console.error('Error loading tasks:', error);
    }
  };

  const checkPendingTasks = async () => {
    try {
      const { data } = await supabase
        .from('generation_tasks')
        .select('task_id')
        .in('state', ['waiting', 'generating']);
      
      if (data && data.length > 0) {
        for (const task of data) {
          await checkTaskStatus(task.task_id);
        }
      }
    } catch (error) {
      console.error('Error checking pending tasks:', error);
    }
  };

  const checkTaskStatus = async (taskId: string) => {
    try {
      const { data } = await supabase.functions.invoke('check-video-status', {
        body: { taskId },
      });
      await loadTasks();
      await loadCoins();
      // Also refresh scenes if we're viewing a project
      if (selectedProjectId) {
        await fetchProjects();
      }
    } catch (error) {
      console.error('Error checking status:', error);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: 'Error',
        description: 'Image must be less than 5MB',
        variant: 'destructive',
      });
      return;
    }

    setUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user?.id}/${Date.now()}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('video-source-images')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('video-source-images')
        .getPublicUrl(fileName);

      setSourceImageUrl(urlData.publicUrl);
    } catch (error: any) {
      toast({
        title: 'Upload failed',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleGenerate = async () => {
    if (generationType === 'text' && !prompt.trim()) {
      toast({
        title: 'Error',
        description: 'Please enter a prompt',
        variant: 'destructive',
      });
      return;
    }

    if (generationType === 'image' && !sourceImageUrl) {
      toast({
        title: 'Error',
        description: 'Please upload an image',
        variant: 'destructive',
      });
      return;
    }

    if (coins < 1) {
      setShowNoCoinDialog(true);
      return;
    }

    setGenerating(true);

    try {
      if (isLongVideo) {
        if (!userSupportsLongVideo) {
          toast({
            title: 'Upgrade Required',
            description: 'Your current plan does not support long video generation. Please upgrade to a plan with this feature.',
            variant: 'destructive',
          });
          setGenerating(false);
          return;
        }
        
        const { data: segmentData, error: segmentError } = await supabase.functions.invoke('split-prompt-segments', {
          body: {
            prompt: prompt,
            targetDuration: targetDuration
          }
        });

        if (segmentError) {
          await loadCoins();
          throw segmentError;
        }

        const segments = segmentData.segments as string[];
        
        toast({
          title: 'Creating long video',
          description: `Generating ${segments.length} segments...`,
        });

        let successCount = 0;
        let errorOccurred = false;
        
        for (let i = 0; i < segments.length; i++) {
          const { error } = await supabase.functions.invoke('create-video-task', {
            body: {
              generation_type: generationType,
              prompt: segments[i],
              source_image_url: sourceImageUrl || undefined,
              aspect_ratio: aspectRatio,
              n_frames: nFrames,
              remove_watermark: removeWatermark,
              is_long_video: true,
              segment_index: i,
              total_segments: segments.length,
              project_name: projectName || 'Untitled',
              target_duration: targetDuration,
            },
          });

          if (error) {
            console.error(`Error creating segment ${i}:`, error);
            errorOccurred = true;
            toast({
              title: 'Segment error',
              description: error.message || 'Failed to create segment',
              variant: 'destructive',
            });
            if (i === 0) break;
            continue;
          }

          successCount++;
          await new Promise(resolve => setTimeout(resolve, 1000));
        }

        if (successCount > 0 && !errorOccurred) {
          toast({
            title: 'All segments queued',
            description: `${successCount} videos are being generated`,
          });
        }
      } else {
        const { data, error } = await supabase.functions.invoke('create-video-task', {
          body: {
            generation_type: generationType,
            prompt: prompt || undefined,
            source_image_url: sourceImageUrl || undefined,
            aspect_ratio: aspectRatio,
            n_frames: nFrames,
            remove_watermark: removeWatermark,
            project_name: projectName || 'Untitled',
          },
        });

        if (error) {
          await loadCoins();
          throw error;
        }

        toast({
          title: 'Generation started',
          description: 'Your video is being created',
        });
      }

      setPrompt('');
      setProjectName('');
      setSourceImageUrl('');
      await loadTasks();
      await loadCoins();
    } catch (error: any) {
      console.error('Error generating:', error);
      toast({
        title: 'Generation failed',
        description: error.message || 'Failed to start generation',
        variant: 'destructive',
      });
      await loadCoins();
    } finally {
      setGenerating(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  const generatingTasks = tasks.filter(t => t.state === 'waiting' || t.state === 'generating');
  
  // Only show combined videos in Combined tab (generation_type === 'combined')
  const combinedVideos = tasks.filter(t => 
    t.generation_type === 'combined' && 
    t.state === 'success' &&
    t.result_urls && 
    t.result_urls.length > 0
  );
  
  // Library shows all videos EXCEPT combined ones (those go to Combined tab)
  const completedTasks = tasks.filter(t => 
    (t.state === 'success' || t.state === 'fail' || t.state === 'segments_ready') &&
    t.generation_type !== 'combined'  // Exclude combined videos from library
  );

  const getTaskProgress = (task: GenerationTask) => {
    if (task.is_long_video && task.total_segments) {
      return ((task.completed_segments || 0) / task.total_segments) * 100;
    }
    return task.state === 'generating' ? 50 : 0;
  };

  const getVideoUrl = (task: GenerationTask): string | null => {
    if (task.result_urls && task.result_urls.length > 0) {
      return task.result_urls[0];
    }
    return null;
  };
  
  const getVideoUrls = (task: GenerationTask): string[] => {
    if (task.result_urls && task.result_urls.length > 0) {
      return task.result_urls;
    }
    return [];
  };

  const handleVideoSelection = (taskId: string, checked: boolean) => {
    setSelectedVideoIds(prev => 
      checked ? [...prev, taskId] : prev.filter(id => id !== taskId)
    );
  };

  const handleCombineVideos = async () => {
    if (selectedVideoIds.length < 2) {
      toast({
        title: 'Select at least 2 videos',
        description: 'You need to select at least 2 videos to combine them',
        variant: 'destructive',
      });
      return;
    }

    if (coins < 1) {
      setShowNoCoinDialog(true);
      return;
    }

    setCombining(true);
    try {
      const selectedTasks = tasks.filter(t => selectedVideoIds.includes(t.id));
      const videoUrls = selectedTasks
        .map(t => getVideoUrl(t))
        .filter((url): url is string => url !== null);

      if (videoUrls.length !== selectedVideoIds.length) {
        throw new Error('Some selected videos are not available');
      }

      const { data, error } = await supabase.functions.invoke('combine-video-segments', {
        body: {
          videoUrls: videoUrls,
          projectName: `Combined Video ${new Date().toLocaleDateString()}`,
        },
      });

      if (error) throw error;

      toast({
        title: 'Videos combined successfully!',
        description: 'Check the Combined tab to view and download',
      });

      setSelectedVideoIds([]);
      setActiveTab('combined'); // Switch to Combined tab
      await loadTasks();
      await loadCoins();
    } catch (error: any) {
      console.error('Error combining videos:', error);
      toast({
        title: 'Combination failed',
        description: error.message || 'Failed to combine videos',
        variant: 'destructive',
      });
    } finally {
      setCombining(false);
    }
  };


  // If viewing a specific project, show ProjectView
  if (selectedProjectId) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
        <nav className="border-b border-border/40 bg-background/80 backdrop-blur-xl sticky top-0 z-50">
          <div className="mx-auto max-w-7xl px-6">
            <div className="flex h-14 items-center justify-between">
              <h1 className="text-lg font-medium">Video Generator</h1>
              <div className="flex items-center gap-3">
                <Button variant="ghost" size="sm" onClick={() => navigate('/pricing')}>
                  Pricing
                </Button>
                {isAdmin && (
                  <Button variant="ghost" size="sm" onClick={() => navigate('/admin')}>
                    <Shield className="h-4 w-4" />
                  </Button>
                )}
                <div className="flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5">
                  <Coins className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium">{coins}</span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleSignOut}
                  className="rounded-full h-8 w-8 p-0"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </nav>
        <main className="mx-auto max-w-7xl px-6 py-12">
          <ProjectView 
            projectId={selectedProjectId} 
            onBack={() => setSelectedProjectId(null)} 
          />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      {/* Minimal Top Bar */}
      <nav className="border-b border-border/40 bg-background/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex h-14 items-center justify-between">
            <h1 className="text-lg font-medium">Video Generator</h1>
            <div className="flex items-center gap-3">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setShowChatDialog(true)}
                className="gap-2"
              >
                <MessageSquare className="h-4 w-4" />
                AI Assistant
              </Button>
              <Button variant="ghost" size="sm" onClick={() => navigate('/pricing')}>
                Pricing
              </Button>
              {isAdmin && (
                <Button variant="ghost" size="sm" onClick={() => navigate('/admin')}>
                  <Shield className="h-4 w-4" />
                </Button>
              )}
              <div className="flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5">
                <Coins className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium">{coins}</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSignOut}
                className="rounded-full h-8 w-8 p-0"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content - Veo 3 Style */}
      <main className="mx-auto max-w-5xl px-6 py-12">
        <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as 'generate' | 'projects' | 'history' | 'combined')} className="w-full">
          <TabsList className="grid w-full max-w-3xl mx-auto grid-cols-4 h-11 rounded-full bg-muted/50 mb-12">
            <TabsTrigger value="generate" className="rounded-full">Create</TabsTrigger>
            <TabsTrigger value="projects" className="rounded-full">
              <FolderOpen className="mr-2 h-4 w-4" />
              Projects
            </TabsTrigger>
            <TabsTrigger value="combined" className="rounded-full">
              <Link2 className="mr-2 h-4 w-4" />
              Combined
            </TabsTrigger>
            <TabsTrigger value="history" className="rounded-full">Library</TabsTrigger>
          </TabsList>

          <TabsContent value="generate" className="space-y-8">
            {/* Large Centered Generation Area */}
            <div className="text-center space-y-8">
              <div className="space-y-3">
                <h2 className="text-4xl font-medium tracking-tight">Create a video</h2>
                <p className="text-muted-foreground text-lg">Describe your vision and bring it to life</p>
              </div>

              {/* Type Selection */}
              <div className="flex justify-center">
                <Tabs value={generationType} onValueChange={(value) => setGenerationType(value as 'text' | 'image')} className="w-auto">
                  <TabsList className="h-11 rounded-full bg-muted/30">
                    <TabsTrigger value="text" className="rounded-full px-6">
                      <Type className="mr-2 h-4 w-4" />
                      Text to Video
                    </TabsTrigger>
                    <TabsTrigger value="image" className="rounded-full px-6">
                      <ImageIcon className="mr-2 h-4 w-4" />
                      Image to Video
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              {/* Image Upload (if image mode) */}
              {generationType === 'image' && (
                <Card className="max-w-2xl mx-auto border-dashed border-2">
                  <CardContent className="pt-6">
                    {!sourceImageUrl ? (
                      <div className="text-center py-8">
                        <Input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          disabled={uploading || generating}
                          className="hidden"
                          id="image-upload"
                        />
                        <Label htmlFor="image-upload" className="cursor-pointer">
                          <div className="space-y-3">
                            <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                              <ImageIcon className="h-8 w-8 text-primary" />
                            </div>
                            <div>
                              <p className="font-medium">Upload an image</p>
                              <p className="text-sm text-muted-foreground">
                                {uploading ? 'Uploading...' : 'Click to select an image file'}
                              </p>
                            </div>
                          </div>
                        </Label>
                      </div>
                    ) : (
                      <div className="relative group">
                        <img src={sourceImageUrl} alt="Source" className="w-full h-auto rounded-lg" />
                        <Button
                          variant="destructive"
                          size="sm"
                          className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => setSourceImageUrl('')}
                        >
                          Remove
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Large Prompt Area */}
              <div className="max-w-3xl mx-auto">
                <Textarea
                  placeholder={generationType === 'image' 
                    ? "Describe the motion... (e.g., 'camera slowly zooms in, leaves rustling in the wind')" 
                    : "Describe your video... (e.g., 'a serene sunset over calm ocean waves')"}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  className="min-h-[160px] text-lg resize-none border-border/40 rounded-2xl focus:ring-2 focus:ring-primary/20"
                  disabled={generating}
                />
              </div>

              {/* Options Row */}
              <div className="max-w-3xl mx-auto grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm text-muted-foreground">Aspect Ratio</Label>
                  <Select value={aspectRatio} onValueChange={setAspectRatio} disabled={generating}>
                    <SelectTrigger className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="landscape">16:9</SelectItem>
                      <SelectItem value="portrait">9:16</SelectItem>
                      <SelectItem value="square">1:1</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-sm text-muted-foreground">Duration</Label>
                  <Select 
                    value={isLongVideo ? 'long' : nFrames} 
                    onValueChange={(val) => {
                      if (val === 'long') {
                        if (!userSupportsLongVideo) {
                          toast({
                            title: 'Upgrade Required',
                            description: 'Please upgrade your plan to create long videos',
                            variant: 'destructive',
                          });
                          return;
                        }
                        setIsLongVideo(true);
                        setNFrames('10');
                      } else {
                        setIsLongVideo(false);
                        setNFrames(val);
                      }
                    }} 
                    disabled={generating}
                  >
                    <SelectTrigger className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5">15 seconds</SelectItem>
                      <SelectItem value="10">10 seconds</SelectItem>
                      <SelectItem value="long" disabled={!userSupportsLongVideo}>
                        <span className="flex items-center gap-2">
                          <Crown className="h-3 w-3" />
                          Long Video (20-60s)
                          {!userSupportsLongVideo && ' 🔒'}
                        </span>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-sm text-muted-foreground">Watermark</Label>
                  <Select 
                    value={removeWatermark ? 'remove' : 'keep'} 
                    onValueChange={(val) => setRemoveWatermark(val === 'remove')} 
                    disabled={generating}
                  >
                    <SelectTrigger className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="remove">Remove</SelectItem>
                      <SelectItem value="keep">Keep</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Long Video Settings */}
              {isLongVideo && (
                <Card className="max-w-2xl mx-auto bg-muted/30 border-border/40">
                  <CardContent className="pt-6 space-y-4">
                    <div className="space-y-2">
                      <Label>Target Duration: {targetDuration} seconds</Label>
                      <input
                        type="range"
                        min="20"
                        max="60"
                        step="10"
                        value={targetDuration}
                        onChange={(e) => setTargetDuration(parseInt(e.target.value))}
                        className="w-full"
                        disabled={generating}
                      />
                      <p className="text-sm text-muted-foreground text-center">
                        Will create {Math.ceil(targetDuration / 10)} segments • Each segment is 10 seconds
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="project-name-long">Project Name</Label>
                      <Input
                        id="project-name-long"
                        placeholder="My Video Project"
                        value={projectName}
                        onChange={(e) => setProjectName(e.target.value)}
                        className="rounded-xl"
                        disabled={generating}
                      />
                    </div>
                  </CardContent>
                </Card>
              )}

              {!isLongVideo && (
                <div className="max-w-2xl mx-auto">
                  <Input
                    placeholder="Project name (optional)"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    className="rounded-xl"
                    disabled={generating}
                  />
                </div>
              )}

              {/* Generate Button */}
              <Button 
                onClick={handleGenerate} 
                disabled={generating || (generationType === 'text' && !prompt.trim()) || (generationType === 'image' && !sourceImageUrl)}
                className="h-12 px-8 rounded-full text-base"
                size="lg"
              >
                {generating ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Creating your video...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-5 w-5" />
                    Create Video • 1 coin
                  </>
                )}
              </Button>
            </div>

            {/* Generating Now Section */}
            {generatingTasks.length > 0 && (
              <div className="max-w-3xl mx-auto mt-12">
                <h3 className="text-lg font-medium mb-4 text-center">Creating videos</h3>
                <div className="space-y-3">
                  {generatingTasks.map((task) => (
                    <Card key={task.id} className="border-border/40 bg-card/50 backdrop-blur-sm">
                      <CardContent className="pt-6">
                        <div className="space-y-3">
                          <div className="flex items-start justify-between">
                            <div className="space-y-1 flex-1">
                              <p className="font-medium">{task.project_name || 'Untitled'}</p>
                              <p className="text-sm text-muted-foreground line-clamp-1">
                                {task.prompt || 'Image to video'}
                              </p>
                              {task.is_long_video && task.total_segments && (
                                <p className="text-xs text-primary font-medium">
                                  {task.completed_segments || 0} of {task.total_segments} segments ready
                                </p>
                              )}
                            </div>
                            <Badge variant="secondary" className="rounded-full">
                              {task.state}
                            </Badge>
                          </div>
                          <div className="space-y-1">
                            <Progress value={getTaskProgress(task)} className="h-2" />
                            <p className="text-xs text-muted-foreground text-center">
                              {Math.round(getTaskProgress(task))}%
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="projects" className="space-y-6">
            <div className="max-w-5xl mx-auto">
              <h2 className="text-2xl font-bold mb-6 text-center">Your Projects</h2>
              {projects.length === 0 ? (
                <Card className="p-16 text-center border-dashed border-2">
                  <FolderOpen className="h-20 w-20 mx-auto mb-4 text-muted-foreground/50" />
                  <h3 className="text-xl font-medium mb-2">No projects yet</h3>
                  <p className="text-muted-foreground mb-6">
                    Projects let you create multi-scene videos with full control
                  </p>
                  <Button onClick={() => setActiveTab('generate')}>
                    Create your first project
                  </Button>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {projects.map((project) => (
                    <Card
                      key={project.id}
                      className="cursor-pointer hover:border-primary hover:shadow-lg transition-all group"
                      onClick={() => setSelectedProjectId(project.id)}
                    >
                      <CardContent className="pt-6">
                        <div className="aspect-video bg-muted/30 rounded-lg mb-4 flex items-center justify-center group-hover:bg-muted/50 transition-colors">
                          <FolderOpen className="h-12 w-12 text-muted-foreground" />
                        </div>
                        <h3 className="font-bold text-lg mb-2">{project.project_name}</h3>
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                          <span>{project.scenes?.[0]?.count || 0} scenes</span>
                          <span>{new Date(project.updated_at).toLocaleDateString()}</span>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="combined" className="space-y-6">
            <div className="max-w-5xl mx-auto">
              <h2 className="text-2xl font-bold mb-6 text-center">Combined Videos</h2>
              
              {combinedVideos.length === 0 ? (
                <Card className="border-border/40 bg-card/30 backdrop-blur-sm">
                  <CardContent className="py-16 text-center">
                    <Link2 className="mx-auto h-16 w-16 text-muted-foreground/50 mb-4" />
                    <p className="text-lg font-semibold text-muted-foreground">No combined videos yet</p>
                    <p className="text-sm text-muted-foreground mt-3 mb-6 max-w-md mx-auto">
                      Go to the <strong>Library</strong> tab, select 2 or more videos using the checkboxes, then click the <strong>"Combine Videos"</strong> button that appears at the bottom
                    </p>
                    <Button onClick={() => setActiveTab('history')} variant="outline">
                      Go to Library
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {combinedVideos.map((task) => {
                    const videoUrl = task.result_urls?.[0] || null;
                    
                    if (!videoUrl) return null;
                    
                    return (
                      <Card 
                        key={task.id} 
                        className="border-border/40 bg-card/50 backdrop-blur-sm overflow-hidden group hover:shadow-lg transition-all"
                      >
                        <div className="aspect-video bg-muted/20 relative overflow-hidden">
                          <video 
                            src={videoUrl} 
                            controls
                            className="w-full h-full object-cover"
                            preload="metadata"
                          />
                          
                          <div className="absolute top-3 right-3 z-10">
                            <Badge className="rounded-full backdrop-blur-xl bg-green-500/90 hover:bg-green-500 border-0 text-white shadow-lg">
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              Merged
                            </Badge>
                          </div>
                          
                          {task.total_segments && (
                            <Badge className="absolute bottom-3 left-3 z-10 rounded-full backdrop-blur-xl bg-background/90 border-0 shadow-lg">
                              <Link2 className="h-3 w-3 mr-1" />
                              {task.total_segments} videos merged with FFmpeg
                            </Badge>
                          )}
                        </div>
                        
                        <CardContent className="pt-4 space-y-3">
                          <div>
                            <p className="font-medium line-clamp-1">{task.project_name || 'Merged Video'}</p>
                            <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                              {task.prompt || `${task.total_segments || 'Multiple'} videos merged`}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {new Date(task.complete_time || task.created_at).toLocaleDateString()}
                            </p>
                          </div>
                          
                          <div className="flex gap-2">
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="flex-1 rounded-full" 
                              onClick={() => {
                                const link = document.createElement('a');
                                link.href = videoUrl;
                                link.download = `${task.project_name || 'merged'}_complete.mp4`;
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);
                                toast({ title: 'Downloading merged video!', description: 'Single MP4 file with all videos combined' });
                              }}
                            >
                              <Download className="mr-2 h-4 w-4" />
                              Download Merged Video
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="history" className="space-y-6">
            <div className="max-w-5xl mx-auto">
              {/* Selection Toolbar */}
              {selectedVideoIds.length > 0 && (
                <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-bottom-4">
                  <Card className="border-2 border-primary/20 bg-background/95 backdrop-blur-xl shadow-2xl">
                    <CardContent className="flex items-center gap-4 p-4">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-5 w-5 text-primary" />
                        <span className="font-medium">{selectedVideoIds.length} video{selectedVideoIds.length > 1 ? 's' : ''} selected</span>
                      </div>
                      <div className="h-6 w-px bg-border" />
                      <Button 
                        onClick={handleCombineVideos}
                        disabled={combining || selectedVideoIds.length < 2}
                        className="rounded-full"
                      >
                        {combining ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Combining...
                          </>
                        ) : (
                          <>
                            <Link2 className="mr-2 h-4 w-4" />
                            Combine Videos{selectedVideoIds.length >= 2 ? ` (${selectedVideoIds.length})` : ''} • 1 coin
                          </>
                        )}
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => setSelectedVideoIds([])}
                        className="rounded-full"
                      >
                        Clear
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              )}

              {completedTasks.length === 0 ? (
                <Card className="border-border/40 bg-card/30 backdrop-blur-sm">
                  <CardContent className="py-16 text-center">
                    <Video className="mx-auto h-16 w-16 text-muted-foreground/50 mb-4" />
                    <p className="text-lg text-muted-foreground">Your video library is empty</p>
                    <p className="text-sm text-muted-foreground mt-2 mb-6">
                      Create your first video to see it here
                    </p>
                    <Button onClick={() => setActiveTab('generate')}>
                      Create Video
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {completedTasks.map((task) => {
                    const videoUrl = getVideoUrl(task);
                    const hasVideo = task.state === 'success' && videoUrl;
                    const isSelected = selectedVideoIds.includes(task.id);
                    
                    return (
                      <Card 
                        key={task.id} 
                        className={`border-border/40 bg-card/50 backdrop-blur-sm overflow-hidden group hover:shadow-lg transition-all ${
                          isSelected ? 'ring-2 ring-primary shadow-lg' : ''
                        }`}
                      >
                        <div className="aspect-video bg-muted/20 relative overflow-hidden">
                          {/* Selection Checkbox */}
                          {hasVideo && (
                            <div className="absolute top-3 left-3 z-10">
                              <div className="bg-background/90 backdrop-blur-xl rounded-lg p-1.5 border border-border/40">
                                <Checkbox
                                  checked={isSelected}
                                  onCheckedChange={(checked) => handleVideoSelection(task.id, checked as boolean)}
                                  className="data-[state=checked]:bg-primary"
                                />
                              </div>
                            </div>
                          )}
                          {hasVideo ? (
                            <video 
                              src={videoUrl} 
                              className="w-full h-full object-cover"
                              preload="metadata"
                            />
                          ) : task.state === 'fail' ? (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-destructive/10">
                              <AlertCircle className="h-12 w-12 text-destructive mb-2" />
                              <p className="text-sm text-destructive px-4 text-center">Generation failed</p>
                            </div>
                          ) : task.state === 'segments_ready' ? (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-primary/10">
                              <Video className="h-12 w-12 text-primary mb-2" />
                              <p className="text-sm text-primary px-4 text-center">Segments ready to merge</p>
                            </div>
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Video className="h-12 w-12 text-muted-foreground/50" />
                            </div>
                          )}
                          
                          <div className="absolute top-3 right-3">
                            {task.state === 'success' ? (
                              <Badge className="rounded-full backdrop-blur-xl bg-green-500/90 hover:bg-green-500 border-0 text-white">
                                <CheckCircle2 className="h-3 w-3 mr-1" />
                                Ready
                              </Badge>
                            ) : task.state === 'fail' ? (
                              <Badge variant="destructive" className="rounded-full backdrop-blur-xl bg-destructive/90 border-0">
                                <AlertCircle className="h-3 w-3 mr-1" />
                                Failed
                              </Badge>
                            ) : task.state === 'segments_ready' ? (
                              <Badge className="rounded-full backdrop-blur-xl bg-blue-500/90 hover:bg-blue-500 border-0 text-white">
                                <Video className="h-3 w-3 mr-1" />
                                Segments Ready
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="rounded-full backdrop-blur-xl bg-background/90 border-0">
                                {task.state}
                              </Badge>
                            )}
                          </div>
                          
                          {task.is_long_video && task.total_segments && (
                            <Badge className="absolute bottom-3 left-3 rounded-full backdrop-blur-xl bg-background/90 border-0">
                              <Crown className="h-3 w-3 mr-1" />
                              {task.total_segments} segments
                            </Badge>
                          )}

                          {/* Hover Download Button */}
                          {hasVideo && (
                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <Button size="lg" asChild className="rounded-full">
                                <a href={videoUrl} download>
                                  <Download className="mr-2 h-5 w-5" />
                                  Download
                                </a>
                              </Button>
                            </div>
                          )}
                        </div>
                        
                        <CardContent className="pt-4 space-y-3">
                          <div>
                            <p className="font-medium line-clamp-1">{task.project_name || 'Untitled'}</p>
                            <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                              {task.prompt || 'Image to video'}
                            </p>
                          </div>
                          
                          {task.state === 'fail' && task.fail_msg && (
                            <div className="p-2 bg-destructive/10 rounded-lg border border-destructive/20">
                              <p className="text-xs text-destructive">{task.fail_msg}</p>
                            </div>
                          )}
                          
                          {hasVideo && (
                            <Button variant="outline" size="sm" className="w-full rounded-full" asChild>
                              <a href={videoUrl} download>
                                <Download className="mr-2 h-4 w-4" />
                                Download Video
                              </a>
                            </Button>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </main>

      <AlertDialog open={showNoCoinDialog} onOpenChange={setShowNoCoinDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Coins className="h-5 w-5 text-primary" />
              No Coins Available
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              You've used all your free coins. Purchase more coins to continue creating amazing videos!
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => {
              setShowNoCoinDialog(false);
              navigate('/pricing');
            }}>
              View Pricing Plans
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={showChatDialog} onOpenChange={setShowChatDialog}>
        <DialogContent className="max-w-2xl h-[600px] p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>AI Video Assistant</DialogTitle>
          </DialogHeader>
          <ChatAssistant 
            onApplyPrompt={(prompt) => {
              setPrompt(prompt);
              setShowChatDialog(false);
              toast({
                title: 'Prompt Applied',
                description: 'The AI-generated prompt has been added to your video generation.',
              });
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
