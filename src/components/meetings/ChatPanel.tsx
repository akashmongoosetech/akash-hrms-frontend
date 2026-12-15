import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Send, Smile, Loader2, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { Socket } from 'socket.io-client';
import { getMeetingSocket } from '../../utils/meetingSocket';
import { useToast } from '../../hooks/use-toast';
import API from '../../utils/api';

interface Message {
  _id: string;
  participantId: string;
  senderName: string;
  senderType: string;
  message: string;
  messageType: string;
  createdAt: string;
  reactions?: any[];
}

interface ChatPanelProps {
  meetingId: string;
  participantToken: string;
  participantId?: string;
  participantName?: string;
  participantType?: string;
  socket?: Socket | null;
  allowChat?: boolean;
}

const EMOJIS = ['😀', '😂', '😍', '👍', '👏', '🎉', '🤔', '😭', '🙏', '🔥', '❤️', '💯'];

export const ChatPanel: React.FC<ChatPanelProps> = ({
  meetingId,
  participantToken,
  participantId,
  participantName,
  participantType,
  socket: socketProp,
  allowChat = true,
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const socket = socketProp || getMeetingSocket();

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await API.get(`/meetings/${meetingId}/messages`, {
          params: participantToken ? { pt: participantToken } : undefined,
        });
        if (!cancelled) setMessages(response.data.messages || []);
      } catch (err) {
        console.error('Error fetching chat messages:', err);
        if (!cancelled) {
          toast({ title: 'Chat unavailable', description: 'Could not load previous messages.', variant: 'destructive' });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meetingId, participantToken]);

  // History reconciliation: merge any messages missed while the socket was
  // disconnected/stalled (deduped by _id, chronological order preserved).
  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const response = await API.get(`/meetings/${meetingId}/messages`, {
          params: participantToken ? { pt: participantToken } : undefined,
        });
        if (cancelled) return;
        const fetched: Message[] = response.data.messages || [];
        setMessages(prev => {
          const byId = new Map(prev.map(m => [m._id, m]));
          let changed = false;
          for (const m of fetched) {
            if (!byId.has(m._id)) { byId.set(m._id, m); changed = true; }
          }
          if (!changed) return prev;
          return [...byId.values()].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
        });
      } catch {
        // Transient: socket path and next poll still apply.
      }
    };
    const timer = setInterval(poll, 6000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [meetingId, participantToken]);

  useEffect(() => {
    if (!socket) return;
    const handleChatMessage = (data: Message) => {
      setMessages(prev => (prev.some(m => m._id === data._id) ? prev : [...prev, data]));
    };
    const handleReaction = (data: any) => {
      setMessages(prev => prev.map(m => (m._id === data.messageId ? { ...m, reactions: data.reactions } : m)));
    };
    socket.on('meeting:chat:message', handleChatMessage);
    socket.on('meeting:chat:reaction', handleReaction);
    return () => {
      socket.off('meeting:chat:message', handleChatMessage);
      socket.off('meeting:chat:reaction', handleReaction);
    };
  }, [socket]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || sending) return;
    if (!socket) {
      toast({ title: 'Not connected', description: 'Chat is not connected yet. Please wait a moment.', variant: 'destructive' });
      return;
    }
    setSending(true);
    try {
      socket.emit('meeting:chat:send', { message: newMessage.trim() });
      setNewMessage('');
    } catch (err) {
      console.error('Error sending message:', err);
      toast({ title: 'Error', description: 'Failed to send message', variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-950">
      <div className="p-3 border-b border-slate-800 flex items-center justify-between">
        <h3 className="font-medium text-slate-100">Chat</h3>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs">
            {participantType === 'host' ? 'Host' : participantType === 'cohost' ? 'Co-host' : 'Participant'}
          </Badge>
        </div>
      </div>

      <ScrollArea className="flex-1 overflow-y-auto p-3 space-y-3">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-500">
            <MessageSquare className="h-12 w-12 mb-2 opacity-50" />
            <p className="text-sm">No messages yet</p>
            <p className="text-xs">Be the first to say hello!</p>
          </div>
        ) : (
          <>
            {messages.map(message => (
              <MessageBubble
                key={message._id}
                message={message}
                isOwn={String(message.participantId) === String(participantId)}
                socket={socket}
                participantName={participantName || 'You'}
              />
            ))}
            <div ref={messagesEndRef} />
          </>
        )}
      </ScrollArea>

      <Separator className="border-slate-800" />

      {!allowChat && (
        <div className="px-3 pt-3">
          <p className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
            Chat is disabled by the host for this meeting.
          </p>
        </div>
      )}
      <div className="p-3 relative">
        {showEmojiPicker && (
          <div className="absolute bottom-full left-3 mb-2 p-2 bg-slate-800 rounded-lg border border-slate-700 shadow-lg z-10">
            <div className="grid grid-cols-6 gap-1">
              {EMOJIS.map(emoji => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    setNewMessage(prev => prev + emoji);
                    setShowEmojiPicker(false);
                  }}
                  className="p-1 text-2xl hover:bg-slate-700 rounded"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        )}
        <form onSubmit={handleSendMessage} className="flex items-end gap-2">
          <div className="relative flex-1">
            <Input
              value={newMessage}
              onChange={e => setNewMessage(e.target.value)}
              placeholder={allowChat ? 'Type a message...' : 'Chat is disabled'}
              className="pr-10 bg-slate-800 border-slate-700 text-white placeholder-slate-500"
              disabled={sending || !allowChat}
            />
            <div className="absolute right-2 bottom-2 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                className="p-1 text-slate-400 hover:text-white"
                aria-label="Add emoji"
              >
                <Smile className="h-5 w-5" />
              </button>
            </div>
          </div>
          <Button
            type="submit"
            disabled={!newMessage.trim() || sending || !allowChat}
            className="h-10 px-4"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </form>
      </div>
    </div>
  );
};

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  socket: Socket | null;
  participantName: string;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ message, isOwn, socket, participantName }) => {
  const [showReactionPicker, setShowReactionPicker] = useState(false);

  const reactions: Record<string, number> = {};
  (message.reactions || []).forEach((r: any) => {
    const emoji = r.emoji;
    if (emoji) reactions[emoji] = (reactions[emoji] || 0) + 1;
  });

  const addReaction = (emoji: string) => {
    socket?.emit('meeting:chat:reaction', { messageId: message._id, emoji });
    setShowReactionPicker(false);
  };

  return (
    <div className={`flex gap-2 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
      <Avatar className="h-8 w-8 flex-shrink-0">
        <AvatarFallback className="bg-blue-500 text-xs font-bold">
          {(isOwn ? participantName : message.senderName).charAt(0).toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <div className={`max-w-[70%] ${isOwn ? 'text-right' : 'text-left'}`}>
        {!isOwn && (
          <p className="text-xs text-slate-400 mb-1 ml-1">{message.senderName}</p>
        )}
        <div
          className={`inline-block px-3 py-2 rounded-2xl cursor-context-menu ${
            isOwn
              ? 'bg-blue-600 text-white rounded-tr-none'
              : 'bg-slate-800 text-white rounded-tl-none'
          }`}
          onContextMenu={e => {
            e.preventDefault();
            setShowReactionPicker(v => !v);
          }}
          title="Right-click to react"
        >
          <p className="text-sm whitespace-pre-wrap">{message.message}</p>
          <p className="text-xs opacity-60 mt-1">
            {format(new Date(message.createdAt), 'h:mm a')}
          </p>
        </div>
        {showReactionPicker && (
          <div className={`flex gap-1 mt-1 ${isOwn ? 'justify-end' : 'justify-start'}`}>
            {EMOJIS.slice(0, 6).map(emoji => (
              <button
                key={emoji}
                type="button"
                onClick={() => addReaction(emoji)}
                className="px-1.5 py-0.5 text-lg bg-slate-700 rounded-full hover:bg-slate-600"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
        {Object.keys(reactions).length > 0 && (
          <div className={`flex gap-1 mt-1 ml-1 ${isOwn ? 'justify-end' : 'justify-start'}`}>
            {Object.entries(reactions).map(([emoji, count]) => (
              <button
                key={emoji}
                type="button"
                onClick={() => addReaction(emoji)}
                className="px-2 py-0.5 text-xs bg-slate-700 rounded-full hover:bg-slate-600"
              >
                {emoji} {count}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
