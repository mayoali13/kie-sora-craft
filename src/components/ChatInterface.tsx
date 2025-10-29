import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2, Send, Plus, Trash2, Copy, MessageSquare, MoreVertical } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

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
  const scrollRef = useRef<HTMLDivElement>(null);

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
        .order('created_at', { ascending: true});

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
      
      toast({
        title: 'New conversation created',
      });
    } catch (error) {
      console.error('Error creating conversation:', error);
      toast({
        title: 'Error',
        description: 'Failed to create conversation',
        variant: 'destructive',
      });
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
      toast({
        title: 'Error',
        description: 'Failed to delete conversation',
        variant: 'destructive',
      });
    }
  };

  const duplicateConversation = async (conversationId: string) => {
    try {
      // Get original conversation messages
      const { data: originalMessages, error: messagesError }: any = await (supabase as any)
        .from('chat_messages')
        .select('role, content')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (messagesError) throw messagesError;

      // Create new conversation
      const { data: newConv, error: convError }: any = await (supabase as any)
        .from('chat_conversations')
        .insert({
          user_id: user?.id,
          title: 'Copy of Conversation',
        })
        .select('id, title, created_at')
        .single();

      if (convError) throw convError;

      // Copy messages
      if (originalMessages && originalMessages.length > 0) {
        const newMessages = originalMessages.map((msg: any) => ({
          conversation_id: newConv.id,
          role: msg.role,
          content: msg.content,
        }));

        const { error: insertError }: any = await (supabase as any)
          .from('chat_messages')
          .insert(newMessages);

        if (insertError) throw insertError;
      }

      setConversations([newConv, ...conversations]);
      setActiveConversationId(newConv.id);

      toast({
        title: 'Conversation duplicated',
      });
    } catch (error) {
      console.error('Error duplicating conversation:', error);
      toast({
        title: 'Error',
        description: 'Failed to duplicate conversation',
        variant: 'destructive',
      });
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || !activeConversationId || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setIsLoading(true);

    try {
      // Save user message
      const { error: userMsgError }: any = await (supabase as any)
        .from('chat_messages')
        .insert({
          conversation_id: activeConversationId,
          role: 'user',
          content: userMessage,
        });

      if (userMsgError) throw userMsgError;

      // Reload messages to show user message
      await loadMessages(activeConversationId);

      // Call AI
      const { data, error } = await supabase.functions.invoke('chat-ai', {
        body: {
          conversationId: activeConversationId,
          message: userMessage,
        },
      });

      if (error) throw error;

      // Save AI response
      const { error: aiMsgError }: any = await (supabase as any)
        .from('chat_messages')
        .insert({
          conversation_id: activeConversationId,
          role: 'assistant',
          content: data.response,
        });

      if (aiMsgError) throw aiMsgError;

      // Reload messages to show AI response
      await loadMessages(activeConversationId);

      // Update conversation title if it's the first message
      const conv = conversations.find(c => c.id === activeConversationId);
      if (conv && conv.title === 'New Conversation') {
        const newTitle = userMessage.slice(0, 50) + (userMessage.length > 50 ? '...' : '');
        await (supabase as any)
          .from('chat_conversations')
          .update({ title: newTitle })
          .eq('id', activeConversationId);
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
    }
  };

  return (
    <div className="flex h-[calc(100vh-120px)] gap-4">
      {/* Conversations Sidebar */}
      <Card className="w-80 p-4 flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold">Conversations</h3>
          <Button size="sm" onClick={createNewConversation}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        
        <ScrollArea className="flex-1">
          <div className="space-y-2">
            {conversations.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No conversations yet</p>
              </div>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`p-3 rounded-lg cursor-pointer hover:bg-muted/50 transition-colors flex items-center justify-between group ${
                    activeConversationId === conv.id ? 'bg-muted' : ''
                  }`}
                  onClick={() => setActiveConversationId(conv.id)}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{conv.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(conv.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="opacity-0 group-hover:opacity-100 h-8 w-8 p-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => duplicateConversation(conv.id)}>
                        <Copy className="h-4 w-4 mr-2" />
                        Duplicate
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => deleteConversation(conv.id)}
                        className="text-destructive"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </Card>

      {/* Chat Area */}
      <Card className="flex-1 flex flex-col">
        {activeConversationId ? (
          <>
            <ScrollArea className="flex-1 p-6">
              <div className="space-y-4 max-w-3xl mx-auto">
                {messages.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>Start a conversation with AI</p>
                    <p className="text-sm mt-2">This chat is completely free!</p>
                  </div>
                ) : (
                  messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${
                        message.role === 'user' ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                          message.role === 'user'
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted'
                        }`}
                      >
                        <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                      </div>
                    </div>
                  ))
                )}
                <div ref={scrollRef} />
              </div>
            </ScrollArea>

            <div className="p-4 border-t">
              <div className="max-w-3xl mx-auto flex gap-2">
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage()}
                  placeholder="Type your message..."
                  disabled={isLoading}
                  className="flex-1"
                />
                <Button onClick={sendMessage} disabled={isLoading || !input.trim()}>
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <div className="text-center">
              <MessageSquare className="h-16 w-16 mx-auto mb-4 opacity-50" />
              <p className="text-lg mb-2">No conversation selected</p>
              <Button onClick={createNewConversation}>
                <Plus className="h-4 w-4 mr-2" />
                Start New Chat
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
