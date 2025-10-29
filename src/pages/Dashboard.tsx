import { GeminiChat } from '@/components/GeminiChat';
import { toast } from 'sonner';

export default function Dashboard() {
  const handleCreateVideo = () => {
    toast.info('Video generation coming soon! Use the chat to plan your video.');
  };

  return <GeminiChat onCreateVideo={handleCreateVideo} />;
}
