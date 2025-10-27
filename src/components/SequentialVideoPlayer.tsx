import { useState, useRef, useEffect } from 'react';
import { Play, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Button } from './ui/button';
import { Progress } from './ui/progress';

interface SequentialVideoPlayerProps {
  videoUrls: string[];
  className?: string;
}

export function SequentialVideoPlayer({ videoUrls, className = '' }: SequentialVideoPlayerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => {
      const progress = (video.currentTime / video.duration) * 100;
      setProgress(progress || 0);
    };

    const handleEnded = () => {
      if (currentIndex < videoUrls.length - 1) {
        // Move to next video
        setCurrentIndex(prev => prev + 1);
        setIsPlaying(true);
      } else {
        // All videos finished
        setIsPlaying(false);
        setProgress(100);
      }
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('ended', handleEnded);

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('ended', handleEnded);
    };
  }, [currentIndex, videoUrls.length]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // Load new video when index changes
    video.load();
    if (isPlaying) {
      video.play().catch(console.error);
    }
  }, [currentIndex, isPlaying]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
    } else {
      video.play().catch(console.error);
    }
    setIsPlaying(!isPlaying);
  };

  const restart = () => {
    setCurrentIndex(0);
    setProgress(0);
    setIsPlaying(true);
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const totalDuration = videoUrls.length * 10; // Assuming 10s per video

  return (
    <div className={`relative ${className}`}>
      <video
        ref={videoRef}
        src={videoUrls[currentIndex]}
        className="w-full h-full object-cover rounded-lg"
        muted={isMuted}
        playsInline
      />

      {/* Controls Overlay */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-4">
        {/* Progress Bar */}
        <div className="mb-3">
          <Progress value={progress} className="h-1.5 bg-white/20" />
          <div className="flex justify-between text-xs text-white/80 mt-1">
            <span>Video {currentIndex + 1} of {videoUrls.length}</span>
            <span>~{totalDuration}s total</span>
          </div>
        </div>

        {/* Control Buttons */}
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={restart}
            className="h-9 w-9 rounded-full bg-white/10 hover:bg-white/20 text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={togglePlay}
            className="h-12 w-12 rounded-full bg-white/90 hover:bg-white text-black"
          >
            {isPlaying ? (
              <Pause className="h-6 w-6 fill-current" />
            ) : (
              <Play className="h-6 w-6 fill-current ml-0.5" />
            )}
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={toggleMute}
            className="h-9 w-9 rounded-full bg-white/10 hover:bg-white/20 text-white"
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
