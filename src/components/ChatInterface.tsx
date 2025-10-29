import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2, Plus, Mic, Sparkles, Trash2, Copy, Menu, PenSquare, Settings, Search, Gem } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';
import { MessageContent } from '@/components/MessageContent';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface Message {
  id: string;
  role: string;
  content: string;
  created_at: string;
}

interface Conversation {
  id: string;
  title: string;
  created_at: string;
}

export function ChatInterface() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [model, setModel] = useState('2.5 Flash');
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Get user's first name for greeting
  const userName = user?.email?.split('@')[0] || 'there';

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      // Handle file upload logic here
      toast({
        title: 'File uploaded',
        description: `${files[0].name} has been uploaded`,
      });
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (activeConversationId) {
      loadMessages(activeConversationId);
    }
  }, [activeConversationId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const loadConversations = async () => {
    try {
      const { data, error }: any = await (supabase as any)
        .from('chat_conversations')
        .select('id, title, created_at')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setConversations(data || []);
      
      if (data && data.length > 0 && !activeConversationId) {
        setActiveConversationId(data[0].id);
      }
    } catch (error) {
      console.error('Error loading conversations:', error);
    }
  };

  const loadMessages = async (conversationId: string) => {
    try {
      const { data, error }: any = await (supabase as any)
        .from('chat_messages')
        .select('id, role, content, created_at')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setMessages(data || []);
    } catch (error) {
      console.error('Error loading messages:', error);
    }
  };

  const createNewConversation = async () => {
    try {
      const { data, error }: any = await (supabase as any)
        .from('chat_conversations')
        .insert({
          user_id: user?.id,
          title: 'New Conversation',
        })
        .select('id, title, created_at')
        .single();

      if (error) throw error;
      
      setConversations([data, ...conversations]);
      setActiveConversationId(data.id);
      setMessages([]);
      inputRef.current?.focus();
      
      toast({
        title: 'New conversation started',
      });
    } catch (error) {
      console.error('Error creating conversation:', error);
    }
  };

  const deleteConversation = async (conversationId: string) => {
    try {
      const { error }: any = await (supabase as any)
        .from('chat_conversations')
        .delete()
        .eq('id', conversationId);

      if (error) throw error;

      setConversations(conversations.filter(c => c.id !== conversationId));
      
      if (activeConversationId === conversationId) {
        const remaining = conversations.filter(c => c.id !== conversationId);
        setActiveConversationId(remaining[0]?.id || null);
        setMessages([]);
      }

      toast({
        title: 'Conversation deleted',
      });
    } catch (error) {
      console.error('Error deleting conversation:', error);
    }
  };

  const duplicateConversation = async (conversationId: string) => {
    try {
      const { data: originalMessages, error: messagesError }: any = await (supabase as any)
        .from('chat_messages')
        .select('role, content')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (messagesError) throw messagesError;

      const { data: newConv, error: convError }: any = await (supabase as any)
        .from('chat_conversations')
        .insert({
          user_id: user?.id,
          title: 'Copy of Conversation',
        })
        .select('id, title, created_at')
        .single();

      if (convError) throw convError;

      if (originalMessages && originalMessages.length > 0) {
        const newMessages = originalMessages.map((msg: any) => ({
          conversation_id: newConv.id,
          role: msg.role,
          content: msg.content,
        }));

        await (supabase as any).from('chat_messages').insert(newMessages);
      }

      setConversations([newConv, ...conversations]);
      setActiveConversationId(newConv.id);

      toast({
        title: 'Conversation duplicated',
      });
    } catch (error) {
      console.error('Error duplicating conversation:', error);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setIsLoading(true);

    // Create new conversation if none exists
    let convId = activeConversationId;
    if (!convId) {
      const { data: newConv }: any = await (supabase as any)
        .from('chat_conversations')
        .insert({
          user_id: user?.id,
          title: userMessage.slice(0, 50) + (userMessage.length > 50 ? '...' : ''),
        })
        .select('id, title, created_at')
        .single();
      
      if (newConv) {
        convId = newConv.id;
        setActiveConversationId(convId);
        setConversations([newConv, ...conversations]);
      }
    }

    try {
      await (supabase as any)
        .from('chat_messages')
        .insert({
          conversation_id: convId,
          role: 'user',
          content: userMessage,
        });

      await loadMessages(convId!);

      const { data, error } = await supabase.functions.invoke('chat-ai', {
        body: {
          conversationId: convId,
          message: userMessage,
        },
      });

      if (error) throw error;

      await (supabase as any)
        .from('chat_messages')
        .insert({
          conversation_id: convId,
          role: 'assistant',
          content: data.response,
        });

      await loadMessages(convId!);

      const conv = conversations.find(c => c.id === convId);
      if (conv && conv.title === 'New Conversation') {
        const newTitle = userMessage.slice(0, 50) + (userMessage.length > 50 ? '...' : '');
        await (supabase as any)
          .from('chat_conversations')
          .update({ title: newTitle })
          .eq('id', convId);
        await loadConversations();
      }
    } catch (error: any) {
      console.error('Error sending message:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to send message',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex w-full h-screen overflow-hidden">
        {/* History Sidebar with Toggle */}
        <ChatSidebar
          conversations={conversations}
          activeConversationId={activeConversationId}
          onSelectConversation={setActiveConversationId}
          onDeleteConversation={deleteConversation}
          onDuplicateConversation={duplicateConversation}
          onNewChat={createNewConversation}
        />

        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col bg-background w-full h-full overflow-hidden">
          {/* Top Bar with Menu Toggle - Mobile */}
          <div className="w-full border-b bg-background flex-shrink-0 z-10 md:hidden">
            <div className="flex items-center justify-between px-4 py-3">
              <SidebarTrigger className="h-10 w-10 rounded-lg hover:bg-muted">
                <Menu className="h-5 w-5" />
              </SidebarTrigger>
              <h2 className="text-lg font-medium">MayoGen</h2>
              <div className="w-10" /> {/* Spacer */}
            </div>
          </div>

          {messages.length === 0 ? (
            <div className="flex-1 flex items-center justify-center w-full px-4">
              <div className="text-center space-y-6 md:space-y-8 max-w-2xl">
                <h1 className="text-3xl sm:text-4xl md:text-5xl font-normal text-primary capitalize">
                  Hello, {userName}
                </h1>
              </div>
            </div>
          ) : (
            <div className="flex-1 w-full overflow-y-auto min-h-0">
              <div className="max-w-3xl mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 md:py-8 space-y-4 sm:space-y-6 md:space-y-8">
                {messages.map((message) => (
                  <div key={message.id} className="flex gap-2 sm:gap-3 md:gap-4">
                    <div className={`flex-shrink-0 w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center text-sm sm:text-base md:text-lg ${
                      message.role === 'user' 
                        ? 'bg-primary/10' 
                        : 'bg-gradient-to-br from-blue-500 to-purple-600'
                    }`}>
                      {message.role === 'user' ? '👤' : (
                        <span className="text-white font-semibold text-xs sm:text-xs md:text-sm">G</span>
                      )}
                    </div>
                    <div className="flex-1 space-y-2 pt-0.5 sm:pt-1">
                      <div className="text-sm sm:text-base leading-relaxed prose prose-sm max-w-none dark:prose-invert">
                        <MessageContent content={message.content} />
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={scrollRef} />
              </div>
            </div>
          )}

          {/* Input Area - Fully Responsive & Fixed */}
          <div className="flex-shrink-0 w-full bg-background z-20 border-t">
            <div className="max-w-3xl mx-auto px-2 sm:px-3 md:px-6 py-3 sm:py-4 md:py-6">
              <div className="relative bg-background rounded-2xl sm:rounded-3xl border border-border hover:border-border/80 hover:shadow-lg transition-all duration-200">
                <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2 px-2 sm:px-3 md:px-4 py-2 sm:py-2.5 md:py-3">
                  {/* File Upload Input (hidden) */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={handleFileUpload}
                    accept="image/*,.pdf,.doc,.docx,.txt,.csv,.json"
                    multiple
                  />

                  {/* Plus Icon for File Upload */}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="rounded-full h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 p-0 hover:bg-muted flex-shrink-0"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Plus className="h-4 w-4 sm:h-4 sm:w-4 md:h-5 md:w-5" />
                  </Button>

                  {/* Tools Button - Hidden on mobile */}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="hidden sm:flex rounded-full h-9 md:h-10 gap-1.5 md:gap-2 px-2 md:px-3 hover:bg-muted flex-shrink-0"
                  >
                    <Sparkles className="h-3.5 w-3.5 md:h-4 md:w-4" />
                    <span className="text-xs md:text-sm">Tools</span>
                  </Button>

                  {/* Input */}
                  <Input
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        sendMessage();
                      }
                    }}
                    placeholder="Ask MayoGen"
                    disabled={isLoading}
                    className="flex-1 border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 text-sm sm:text-sm md:text-base h-9 sm:h-10 md:h-12 placeholder:text-muted-foreground/60 min-w-0"
                  />

                  {/* Model Selector */}
                  <Select value={model} onValueChange={setModel}>
                    <SelectTrigger className="w-20 sm:w-24 md:w-32 h-8 sm:h-9 md:h-10 border-0 bg-transparent focus:ring-0 hover:bg-muted rounded-full text-xs sm:text-xs md:text-sm flex-shrink-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2.5 Flash">2.5 Flash</SelectItem>
                      <SelectItem value="2.5 Pro">2.5 Pro</SelectItem>
                    </SelectContent>
                  </Select>

                  {/* Send/Mic Button */}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="rounded-full h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 p-0 hover:bg-muted flex-shrink-0"
                    onClick={sendMessage}
                    disabled={isLoading || !input.trim()}
                  >
                    {isLoading ? (
                      <Loader2 className="h-4 w-4 sm:h-4 sm:w-4 md:h-5 md:w-5 animate-spin" />
                    ) : (
                      <Mic className="h-4 w-4 sm:h-4 sm:w-4 md:h-5 md:w-5" />
                    )}
                  </Button>
                </div>

                {/* Copy and Edit Icons */}
                <div className="flex items-center justify-center gap-2 mt-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 rounded-md hover:bg-muted text-muted-foreground"
                    onClick={() => {
                      if (input) {
                        navigator.clipboard.writeText(input);
                        toast({
                          title: 'Copied to clipboard',
                        });
                      }
                    }}
                  >
                    <Copy className="h-3.5 w-3.5 mr-1.5" />
                    <span className="text-xs">Copy</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 rounded-md hover:bg-muted text-muted-foreground"
                    onClick={() => {
                      setInput('');
                      inputRef.current?.focus();
                    }}
                  >
                    <PenSquare className="h-3.5 w-3.5 mr-1.5" />
                    <span className="text-xs">Clear</span>
                  </Button>
                </div>
              </div>

              <p className="text-xs text-center text-muted-foreground/60 mt-2 sm:mt-2.5 md:mt-3 px-2">
                MayoGen can make mistakes, so double-check it
              </p>
            </div>
          </div>
        </div>
      </div>
    </SidebarProvider>
  );
}

function ChatSidebar({
  conversations,
  activeConversationId,
  onSelectConversation,
  onDeleteConversation,
  onDuplicateConversation,
  onNewChat,
}: {
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onDuplicateConversation: (id: string) => void;
  onNewChat: () => void;
}) {
  const { state } = useSidebar();

  return (
    <Sidebar className={state === 'collapsed' ? 'w-0' : 'w-72'} collapsible="icon">
      <SidebarContent className="bg-muted/10 flex flex-col h-full overflow-hidden">
        {/* Top Section - Fixed (not scrollable) */}
        <div className="flex-shrink-0 px-3 pb-3 pt-6">
          <div className="flex items-center justify-between mb-4">
            <SidebarTrigger className="h-10 w-10 rounded-lg hover:bg-muted">
              <Menu className="h-5 w-5" />
            </SidebarTrigger>
            <Button variant="ghost" size="sm" className="h-10 w-10 rounded-lg hover:bg-muted p-0">
              <Search className="h-5 w-5" />
            </Button>
          </div>

          <div className="text-center mb-4">
            <h2 className="text-xl font-normal">MayoGen</h2>
          </div>

          <Button
            variant="ghost"
            className="w-full justify-start gap-3 h-11 rounded-lg hover:bg-muted mb-2"
            onClick={onNewChat}
          >
            <PenSquare className="h-5 w-5 text-muted-foreground" />
            <span className="font-normal text-muted-foreground">New chat</span>
          </Button>

          <Button
            variant="ghost"
            className="w-full justify-start gap-3 h-11 rounded-lg hover:bg-muted mb-4"
          >
            <Gem className="h-5 w-5 text-muted-foreground" />
            <span className="font-normal text-muted-foreground">Explore Gems</span>
          </Button>

          <div className="mb-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider px-3">Recent</p>
          </div>
        </div>

        {/* Conversation History - Scrollable Area */}
        <div className="flex-1 overflow-hidden">
          <ScrollArea className="h-full">
            <SidebarMenu className="px-2 pb-2">
              {conversations.map((conv) => (
                <SidebarMenuItem key={conv.id}>
                  <div
                    className={`group relative rounded-lg my-0.5 transition-colors ${
                      activeConversationId === conv.id
                        ? 'bg-muted'
                        : 'hover:bg-muted/50'
                    }`}
                  >
                    <SidebarMenuButton
                      onClick={() => onSelectConversation(conv.id)}
                      className="w-full justify-start px-3 py-3 h-auto"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-normal truncate text-foreground/90">
                          {conv.title}
                        </p>
                      </div>
                    </SidebarMenuButton>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 h-8 w-8 p-0 rounded-lg"
                          onClick={(e) => e.stopPropagation()}
                        >
                          ⋮
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem
                          onClick={() => onDuplicateConversation(conv.id)}
                        >
                          <Copy className="h-4 w-4 mr-2" />
                          Duplicate
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => onDeleteConversation(conv.id)}
                          className="text-destructive"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </ScrollArea>
        </div>

        {/* Bottom Section - Fixed (not scrollable) */}
        <div className="flex-shrink-0 p-3 mt-auto">
          <Button
            variant="ghost"
            className="w-full justify-start gap-3 h-11 rounded-lg hover:bg-muted"
          >
            <Settings className="h-5 w-5 text-muted-foreground" />
            <span className="font-normal text-muted-foreground">Settings & help</span>
          </Button>
        </div>
      </SidebarContent>
    </Sidebar>
  );
}
