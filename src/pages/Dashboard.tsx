import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Video, LogOut, Loader2, Download, AlertCircle, Coins, Upload, X, Crown, Shield, Clock } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Progress } from '@/components/ui/progress';

interface GenerationTask {
  id: string;
  prompt: string;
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
  project_name: string;
}

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [generationType, setGenerationType] = useState<'text' | 'image'>('text');
  const [prompt, setPrompt] = useState('');
  const [sourceImage, setSourceImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState('landscape');
  const [nFrames, setNFrames] = useState('10');
  const [videoDuration, setVideoDuration] = useState<number>(10);
  const [removeWatermark, setRemoveWatermark] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [tasks, setTasks] = useState<GenerationTask[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [userCoins, setUserCoins] = useState<number>(0);
  const [userPlan, setUserPlan] = useState<string>('free');
  const [isAdmin, setIsAdmin] = useState(false);
  const [loadingCoins, setLoadingCoins] = useState(true);
  const [projectName, setProjectName] = useState('');
  const [activeTab, setActiveTab] = useState<'generate' | 'history' | 'files'>('generate');
  const [mergingTasks, setMergingTasks] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadTasks();
    loadUserCoins();
    checkAdminStatus();
    
    // Poll for pending tasks every 10 seconds
    const pollInterval = setInterval(() => {
      checkPendingTasks();
    }, 10000);
    
    return () => clearInterval(pollInterval);
  }, []);

  const checkAdminStatus = async () => {
    try {
      const { data } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user?.id)
        .eq('role', 'admin')
        .maybeSingle();

      setIsAdmin(!!data);
    } catch (error) {
      console.error('Error checking admin status:', error);
    }
  };

  const loadUserCoins = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('coins, plan')
        .eq('id', user?.id)
        .single();

      if (error) throw error;
      setUserCoins(data?.coins || 0);
      setUserPlan(data?.plan || 'free');
    } catch (error) {
      console.error('Error loading coins:', error);
    } finally {
      setLoadingCoins(false);
    }
  };

  const checkPendingTasks = async () => {
    try {
      const { data, error } = await supabase
        .from('generation_tasks')
        .select('task_id, state')
        .in('state', ['waiting', 'generating']);

      if (error) throw error;
      
      console.log('Pending tasks found:', data?.length || 0);
      
      if (data && data.length > 0) {
        // Check status for all waiting/generating tasks
        for (const task of data) {
          console.log('Auto-checking task:', task.task_id);
          await checkTaskStatus(task.task_id);
        }
      }
    } catch (error) {
      console.error('Error checking pending tasks:', error);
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
    } finally {
      setLoadingTasks(false);
    }
  };

  const checkTaskStatus = async (taskId: string) => {
    try {
      console.log('Checking status for task:', taskId);
      const { data, error } = await supabase.functions.invoke('check-video-status', {
        body: { taskId },
      });

      console.log('Check status response:', data);
      if (error) {
        console.error('Check status error:', error);
        throw error;
      }
      
      await loadTasks();
      await loadUserCoins();
      
      if (data?.data?.state === 'success') {
        toast({
          title: 'Video Ready!',
          description: 'Your video has been generated successfully.',
        });
      } else if (data?.data?.state === 'segments_ready') {
        toast({
          title: 'Segments Ready!',
          description: 'All video segments are ready. Click "Merge All Videos" to combine them.',
        });
      } else if (data?.data?.state === 'fail') {
        toast({
          title: 'Generation Failed',
          description: data?.data?.failMsg || 'Unknown error occurred',
          variant: 'destructive',
        });
      } else {
        console.log('Task still in state:', data?.data?.state);
      }
    } catch (error: any) {
      console.error('Error checking status:', error);
      toast({
        title: 'Status Check Error',
        description: error.message || 'Failed to check video status',
        variant: 'destructive',
      });
    }
  };

  const handleMergeVideos = async (taskId: string) => {
    setMergingTasks(prev => new Set(prev).add(taskId));
    try {
      toast({
        title: 'Merging Videos',
        description: 'Combining all segments into final video...',
      });

      const { data, error } = await supabase.functions.invoke('combine-video-segments', {
        body: { taskId },
      });

      if (error) throw error;

      await loadTasks();
      
      toast({
        title: 'Success!',
        description: 'Videos merged successfully.',
      });
    } catch (error: any) {
      console.error('Error merging videos:', error);
      toast({
        title: 'Merge Failed',
        description: error.message || 'Failed to merge video segments',
        variant: 'destructive',
      });
    } finally {
      setMergingTasks(prev => {
        const newSet = new Set(prev);
        newSet.delete(taskId);
        return newSet;
      });
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast({
          title: 'Error',
          description: 'Image must be less than 5MB',
          variant: 'destructive',
        });
        return;
      }
      setSourceImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setSourceImage(null);
    setImagePreview(null);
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

    if (!projectName.trim()) {
      toast({
        title: 'Error',
        description: 'Please enter a project name',
        variant: 'destructive',
      });
      return;
    }

    if (generationType === 'image' && !sourceImage) {
      toast({
        title: 'Error',
        description: 'Please upload an image',
        variant: 'destructive',
      });
      return;
    }

    if (prompt.length > 5000) {
      toast({
        title: 'Error',
        description: 'Prompt must be less than 5000 characters',
        variant: 'destructive',
      });
      return;
    }

    // Check if long video is requested
    const isLongVideo = userPlan === 'pro' && videoDuration > 10;

    if (isLongVideo) {
      // Pro plan can create unlimited long videos
      toast({
        title: 'Creating Long Video',
        description: `This will create a ${videoDuration}-second video in multiple segments.`,
      });
    } else {
      // Free plan requires coins
      if (userCoins < 1) {
        toast({
          title: 'Insufficient Coins',
          description: 'You need at least 1 coin to generate a video.',
          variant: 'destructive',
        });
        return;
      }
    }

    setIsGenerating(true);

    try {
      let sourceImageUrl = null;

      // Upload image if image-to-video mode
      if (generationType === 'image' && sourceImage) {
        const fileExt = sourceImage.name.split('.').pop();
        const fileName = `${user?.id}/${Date.now()}.${fileExt}`;
        
        const { error: uploadError } = await supabase.storage
          .from('video-source-images')
          .upload(fileName, sourceImage);

        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage
          .from('video-source-images')
          .getPublicUrl(fileName);

        sourceImageUrl = urlData.publicUrl;
      }

      if (isLongVideo) {
        // Split prompt into segments
        const { data: segmentData, error: segmentError } = await supabase.functions.invoke('split-prompt-segments', {
          body: {
            prompt: prompt,
            targetDuration: videoDuration
          }
        });

        if (segmentError) {
          await loadUserCoins(); // Refresh coin balance
          throw segmentError;
        }

        const segments = segmentData.segments as string[];
        
        toast({
          title: 'Generating Segments',
          description: `Split your prompt into ${segments.length} scenes. Starting generation...`,
        });

        // Create tasks for each segment
        let successCount = 0;
        let errorCount = 0;
        let lastError = null;
        
        for (let i = 0; i < segments.length; i++) {
          const { data, error } = await supabase.functions.invoke('create-video-task', {
            body: {
              generation_type: generationType,
              prompt: segments[i],
              source_image_url: sourceImageUrl,
              aspect_ratio: aspectRatio,
              n_frames: nFrames,
              remove_watermark: removeWatermark,
              is_long_video: true,
              segment_index: i,
              total_segments: segments.length,
              project_name: projectName,
              target_duration: videoDuration,
            },
          });

          if (error) {
            console.error(`Error creating segment ${i}:`, error);
            errorCount++;
            lastError = error;
            
            // Show error toast immediately
            toast({
              title: 'Segment Error',
              description: error.message || 'Failed to create segment',
              variant: 'destructive',
            });
            
            // Stop if first segment fails
            if (i === 0) {
              break;
            }
            continue;
          }

          successCount++;
          
          toast({
            title: `Segment ${i + 1}/${segments.length} Started`,
            description: segments[i].substring(0, 50) + '...',
          });

          // Small delay between requests
          await new Promise(resolve => setTimeout(resolve, 1000));
        }

        if (successCount === 0) {
          throw new Error(lastError?.message || 'Failed to create any video segments');
        }

        if (successCount < segments.length) {
          toast({
            title: 'Partial Success',
            description: `${successCount}/${segments.length} segments started. ${errorCount} failed.`,
            variant: 'destructive',
          });
        } else {
          toast({
            title: 'All Segments Queued',
            description: `${successCount} videos are being generated`,
          });
        }
      } else {
        // Normal single video generation
        const { data, error } = await supabase.functions.invoke('create-video-task', {
          body: {
            generation_type: generationType,
            prompt: prompt || undefined,
            source_image_url: sourceImageUrl,
            aspect_ratio: aspectRatio,
            n_frames: nFrames,
            remove_watermark: removeWatermark,
            project_name: projectName,
          },
        });

        if (error) {
          await loadUserCoins(); // Refresh coin balance
          throw error;
        }

        toast({
          title: 'Generation Started!',
          description: 'Your video is being generated. This may take a few minutes.',
        });

        setTimeout(() => {
          if (data?.taskId) {
            checkTaskStatus(data.taskId);
          }
        }, 10000);
      }

      setPrompt('');
      setProjectName('');
      setSourceImage(null);
      setImagePreview(null);
      await loadTasks();
      await loadUserCoins();
    } catch (error: any) {
      console.error('Error generating video:', error);
      
      // Display clear error message
      let errorMessage = 'Failed to start video generation';
      if (error.message) {
        errorMessage = error.message;
      }
      
      toast({
        title: 'Generation Failed',
        description: errorMessage,
        variant: 'destructive',
      });
      
      // Refresh coin balance to show refunded coins
      await loadUserCoins();
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-hero">
      <nav className="border-b border-border/50 bg-card/50 backdrop-blur-sm">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-primary">
              <Video className="h-6 w-6 text-white" />
            </div>
            <span className="text-xl font-bold">MayoGen V 1.0</span>
          </div>
          <div className="flex items-center gap-4">
            {isAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/admin')}
              >
                <Shield className="mr-2 h-4 w-4" />
                Admin
              </Button>
            )}
            <div className="flex items-center gap-2">
              {userPlan === 'pro' && (
                <Badge className="bg-gradient-primary text-white border-0">
                  <Crown className="h-3 w-3 mr-1" />
                  PRO
                </Badge>
              )}
              <div className="flex items-center gap-2 rounded-lg bg-card border border-border px-3 py-2">
                <Coins className="h-5 w-5 text-primary" />
                <span className="font-semibold">{loadingCoins ? '...' : userCoins}</span>
                <span className="text-xs text-muted-foreground">coins</span>
              </div>
            </div>
            <span className="text-sm text-muted-foreground">{user?.email}</span>
            <Button variant="outline" onClick={signOut} size="sm">
              <LogOut className="mr-2 h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </div>
      </nav>

      <main className="container mx-auto px-6 py-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="mb-2 text-3xl font-bold">MayoGen V 1.0</h1>
            <p className="text-muted-foreground">
              Create, manage, and download your AI-generated videos
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant={activeTab === 'generate' ? 'default' : 'outline'}
              onClick={() => setActiveTab('generate')}
            >
              Create Video
            </Button>
            <Button
              variant={activeTab === 'history' ? 'default' : 'outline'}
              onClick={() => setActiveTab('history')}
            >
              <Clock className="mr-2 h-4 w-4" />
              History
            </Button>
            <Button
              variant={activeTab === 'files' ? 'default' : 'outline'}
              onClick={() => setActiveTab('files')}
            >
              <Download className="mr-2 h-4 w-4" />
              My Files
            </Button>
          </div>
        </div>

        {activeTab === 'generate' && (
        <div className="space-y-6">
          {/* Active Generations Section */}
          {tasks.filter(t => t.state === 'waiting' || t.state === 'generating').length > 0 && (
            <Card className="border-primary/50 shadow-glow">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  Generating Now
                </CardTitle>
                <CardDescription>Your videos are being created</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {tasks.filter(t => t.state === 'waiting' || t.state === 'generating').map((task) => (
                  <div key={task.id} className="rounded-lg border border-border bg-card/50 p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <p className="text-sm font-medium line-clamp-2 mb-1">{task.prompt}</p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Badge variant="outline" className="text-xs">
                            {task.project_name}
                          </Badge>
                          <span>•</span>
                          <span className="capitalize">{task.state}</span>
                        </div>
                      </div>
                      <Loader2 className="h-4 w-4 animate-spin text-primary flex-shrink-0 ml-2" />
                    </div>
                    
                    {task.is_long_video && task.total_segments && (
                      <div className="mt-3 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">
                            Progress: {task.completed_segments || 0} / {task.total_segments} segments
                          </span>
                          <span className="font-semibold text-primary">
                            {Math.round(((task.completed_segments || 0) / task.total_segments) * 100)}%
                          </span>
                        </div>
                        <Progress value={((task.completed_segments || 0) / task.total_segments) * 100} className="h-2" />
                      </div>
                    )}
                    
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full mt-3"
                      onClick={() => checkTaskStatus(task.task_id)}
                    >
                      Refresh Status
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <div className="grid gap-8 lg:grid-cols-2">
            <Card className="border-border/50 shadow-card">
              <CardHeader>
                <CardTitle>Generation Settings</CardTitle>
                <CardDescription>Configure your video parameters</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
              <div className="space-y-3">
                <Label>Generation Mode</Label>
                <RadioGroup value={generationType} onValueChange={(value) => setGenerationType(value as 'text' | 'image')} disabled={isGenerating}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="text" id="text" />
                    <Label htmlFor="text" className="font-normal cursor-pointer">Text to Video</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="image" id="image" />
                    <Label htmlFor="image" className="font-normal cursor-pointer">Image to Video</Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="space-y-2">
                <Label htmlFor="project-name">Project Name *</Label>
                <input
                  id="project-name"
                  type="text"
                  placeholder="My Awesome Video Project"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  disabled={isGenerating}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  maxLength={100}
                />
                <p className="text-xs text-muted-foreground">
                  This name will be used for organizing your video files
                </p>
              </div>

              {generationType === 'text' ? (
                <div className="space-y-2">
                  <Label htmlFor="prompt">Prompt</Label>
                  <Textarea
                    id="prompt"
                    placeholder="A professor stands at the front of a lively classroom..."
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    rows={6}
                    maxLength={5000}
                    disabled={isGenerating}
                  />
                  <p className="text-xs text-muted-foreground">
                    {prompt.length}/5000 characters
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor="image-upload">Upload Image</Label>
                  {!imagePreview ? (
                    <div className="border-2 border-dashed border-border rounded-lg p-8 text-center hover:border-primary transition-colors">
                      <input
                        id="image-upload"
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/jpg"
                        onChange={handleImageChange}
                        disabled={isGenerating}
                        className="hidden"
                      />
                      <label htmlFor="image-upload" className="cursor-pointer">
                        <Upload className="h-12 w-12 mx-auto mb-2 text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">Click to upload image</p>
                        <p className="text-xs text-muted-foreground mt-1">Max 5MB (JPG, PNG, WEBP)</p>
                      </label>
                    </div>
                  ) : (
                    <div className="relative">
                      <img src={imagePreview} alt="Preview" className="w-full rounded-lg border border-border" />
                      <Button
                        size="sm"
                        variant="destructive"
                        className="absolute top-2 right-2"
                        onClick={removeImage}
                        disabled={isGenerating}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                  <div className="space-y-2 mt-4">
                    <Label htmlFor="image-prompt">Prompt (Optional)</Label>
                    <Textarea
                      id="image-prompt"
                      placeholder="Describe how you want the video to animate..."
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      rows={3}
                      maxLength={5000}
                      disabled={isGenerating}
                    />
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="aspect-ratio">Aspect Ratio</Label>
                  <Select value={aspectRatio} onValueChange={setAspectRatio} disabled={isGenerating}>
                    <SelectTrigger id="aspect-ratio">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="landscape">Landscape</SelectItem>
                      <SelectItem value="portrait">Portrait</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="duration">Duration</Label>
                  <Select value={nFrames} onValueChange={setNFrames} disabled={isGenerating}>
                    <SelectTrigger id="duration">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10 seconds</SelectItem>
                      <SelectItem value="15">15 seconds</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {userPlan === 'pro' && (
                <div className="space-y-2 p-4 border border-primary/20 rounded-lg bg-primary/5">
                  <div className="flex items-center gap-2">
                    <Crown className="h-4 w-4 text-primary" />
                    <Label htmlFor="video-duration" className="text-primary font-semibold">
                      Long Video Duration (Pro Only)
                    </Label>
                  </div>
                  <Select 
                    value={videoDuration.toString()} 
                    onValueChange={(value) => setVideoDuration(parseInt(value))} 
                    disabled={isGenerating}
                  >
                    <SelectTrigger id="video-duration">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10 seconds (1 segment)</SelectItem>
                      <SelectItem value="20">20 seconds (2 segments)</SelectItem>
                      <SelectItem value="30">30 seconds (3 segments)</SelectItem>
                      <SelectItem value="60">1 minute (6 segments)</SelectItem>
                      <SelectItem value="120">2 minutes (12 segments)</SelectItem>
                      <SelectItem value="300">5 minutes (30 segments)</SelectItem>
                      <SelectItem value="600">10 minutes (60 segments)</SelectItem>
                      <SelectItem value="1800">30 minutes (180 segments)</SelectItem>
                      <SelectItem value="3600">1 hour (360 segments)</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Your prompt will be split into {Math.ceil(videoDuration / 10)} scene(s)
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between">
                <Label htmlFor="watermark">Remove Watermark</Label>
                <Switch
                  id="watermark"
                  checked={removeWatermark}
                  onCheckedChange={setRemoveWatermark}
                  disabled={isGenerating}
                />
              </div>

              <Button
                onClick={handleGenerate}
                disabled={isGenerating || (generationType === 'text' ? !prompt.trim() : !sourceImage) || (userPlan !== 'pro' && userCoins < 1)}
                className="w-full bg-gradient-primary hover:shadow-glow"
              >
                {isGenerating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isGenerating ? 'Generating...' : 
                  userPlan === 'pro' && videoDuration > 10 ? 
                    `Generate Long Video (${Math.ceil(videoDuration / 10)} segments)` :
                  userCoins < 1 ? 'Insufficient Coins' : 
                  'Generate Video (1 coin)'}
              </Button>
              {userPlan !== 'pro' && userCoins < 1 && (
                <p className="text-xs text-destructive text-center">
                  You need at least 1 coin to generate a video
                </p>
              )}
            </CardContent>
          </Card>
        </div>
        </div>
        )}

        {activeTab === 'history' && (
          <Card className="border-border/50 shadow-card max-w-4xl mx-auto">
            <CardHeader>
              <CardTitle>Generation History</CardTitle>
              <CardDescription>Your recent video generations</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingTasks ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : tasks.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">
                  No videos generated yet. Create your first one!
                </div>
              ) : (
                <div className="space-y-4">
                  {tasks.map((task) => (
                    <div
                      key={task.id}
                      className="rounded-lg border border-border bg-card p-4 hover:shadow-glow transition-all"
                    >
                      <div className="mb-2 flex items-start justify-between">
                        <p className="text-sm font-medium line-clamp-2">{task.prompt}</p>
                        {(task.state === 'waiting' || task.state === 'generating') && (
                          <Loader2 className="h-4 w-4 animate-spin text-primary flex-shrink-0" />
                        )}
                        {task.state === 'success' && (
                          <span className="text-xs bg-accent/20 text-accent px-2 py-1 rounded">Success</span>
                        )}
                        {task.state === 'fail' && (
                          <AlertCircle className="h-4 w-4 text-destructive flex-shrink-0" />
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-2">
                        <span className="font-semibold">{task.project_name}</span>
                        <span>•</span>
                        <span>{task.aspect_ratio}</span>
                        <span>•</span>
                        <span>{task.n_frames}s</span>
                        <span>•</span>
                        <span>{new Date(task.created_at).toLocaleDateString()}</span>
                        {task.is_long_video && task.total_segments && (
                          <>
                            <span>•</span>
                            <Badge variant="outline" className="text-xs">
                              <Crown className="h-3 w-3 mr-1" />
                              Long Video
                            </Badge>
                          </>
                        )}
                      </div>
                      
                      {task.is_long_video && task.total_segments && (
                        <div className="mt-3 space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">
                              Segments: {task.completed_segments || 0} / {task.total_segments}
                            </span>
                            <span className="font-semibold">
                              {Math.round(((task.completed_segments || 0) / task.total_segments) * 100)}%
                            </span>
                          </div>
                          <Progress value={((task.completed_segments || 0) / task.total_segments) * 100} />
                        </div>
                      )}
                      {task.state === 'segments_ready' && (
                        <div className="mt-3">
                          <Button
                            size="sm"
                            variant="default"
                            className="w-full bg-gradient-primary hover:shadow-glow"
                            onClick={() => handleMergeVideos(task.id)}
                            disabled={mergingTasks.has(task.id)}
                          >
                            {mergingTasks.has(task.id) ? (
                              <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Merging Videos...
                              </>
                            ) : (
                              <>
                                <Video className="mr-2 h-4 w-4" />
                                Merge All Videos
                              </>
                            )}
                          </Button>
                        </div>
                      )}
                      {task.state === 'success' && task.result_urls && task.result_urls.length > 0 && (
                        <div className="mt-3 space-y-3">
                          <video
                            src={task.result_urls[0]}
                            controls
                            className="w-full rounded-lg border border-border/50 shadow-sm hover:shadow-glow transition-all"
                            preload="metadata"
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full"
                            onClick={() => window.open(task.result_urls![0], '_blank')}
                          >
                            <Download className="mr-2 h-4 w-4" />
                            Download Video
                          </Button>
                        </div>
                      )}
                      {(task.state === 'waiting' || task.state === 'generating') && (
                        <div className="mt-3">
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full"
                            onClick={() => checkTaskStatus(task.task_id)}
                          >
                            Check Status
                          </Button>
                        </div>
                      )}
                      {task.state === 'fail' && task.fail_msg && (
                        <p className="mt-2 text-xs text-destructive">{task.fail_msg}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === 'files' && (
          <Card className="border-border/50 shadow-card max-w-4xl mx-auto">
            <CardHeader>
              <CardTitle>My Project Files</CardTitle>
              <CardDescription>Browse and download your generated videos organized by project</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingTasks ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : tasks.filter(t => t.state === 'success').length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">
                  No completed projects yet. Generate videos to see them here!
                </div>
              ) : (
                <div className="space-y-6">
                  {Array.from(new Set(tasks.filter(t => t.state === 'success' || t.state === 'segments_ready').map(t => t.project_name))).map((projectName) => {
                    const projectTasks = tasks.filter(t => t.project_name === projectName && (t.state === 'success' || t.state === 'segments_ready'));
                    const hasSegments = projectTasks.some(t => t.is_long_video && t.segment_urls);
                    const finalVideo = projectTasks.find(t => t.result_urls && t.result_urls.length > 0);
                    const segmentsReadyTask = projectTasks.find(t => t.state === 'segments_ready');
                    
                    return (
                      <div key={projectName} className="rounded-lg border border-border bg-card p-6">
                        <div className="flex items-center justify-between mb-4">
                          <div>
                            <h3 className="font-semibold text-lg">{projectName}</h3>
                            <p className="text-sm text-muted-foreground">
                              {projectTasks.length} video{projectTasks.length > 1 ? 's' : ''}
                            </p>
                          </div>
                          {hasSegments && (
                            <Badge variant="outline">
                              <Crown className="h-3 w-3 mr-1" />
                              Long Video Project
                            </Badge>
                          )}
                        </div>
                        
                        {finalVideo && (
                          <div className="mb-4">
                            <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                              <Download className="h-4 w-4" />
                              Final Video
                            </h4>
                            <div className="space-y-2">
                              <video
                                src={finalVideo.result_urls![0]}
                                controls
                                className="w-full rounded-lg border border-border"
                                preload="metadata"
                              />
                              <Button
                                size="sm"
                                variant="outline"
                                className="w-full"
                                onClick={() => window.open(finalVideo.result_urls![0], '_blank')}
                              >
                                <Download className="mr-2 h-4 w-4" />
                                Download Final Video
                              </Button>
                            </div>
                          </div>
                        )}
                        
                        {segmentsReadyTask && (
                          <div className="mb-4">
                            <Button
                              size="default"
                              variant="default"
                              className="w-full bg-gradient-primary hover:shadow-glow"
                              onClick={() => handleMergeVideos(segmentsReadyTask.id)}
                              disabled={mergingTasks.has(segmentsReadyTask.id)}
                            >
                              {mergingTasks.has(segmentsReadyTask.id) ? (
                                <>
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                  Merging Videos...
                                </>
                              ) : (
                                <>
                                  <Video className="mr-2 h-4 w-4" />
                                  Merge All Videos
                                </>
                              )}
                            </Button>
                          </div>
                        )}
                        
                        {hasSegments && (
                          <div>
                            <h4 className="text-sm font-medium mb-2">Segment Videos</h4>
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                              {projectTasks.map((task) => {
                                const segments = task.segment_urls as string[] || [];
                                return segments.map((segmentUrl, idx) => (
                                  <Button
                                    key={`${task.id}-${idx}`}
                                    size="sm"
                                    variant="outline"
                                    className="text-xs"
                                    onClick={() => window.open(segmentUrl, '_blank')}
                                  >
                                    <Download className="mr-1 h-3 w-3" />
                                    Segment {idx + 1}
                                  </Button>
                                ));
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
