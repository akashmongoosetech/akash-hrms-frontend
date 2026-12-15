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
    <div className="flex flex-col h-full bg-meet-surface">
      <div className="p-3 border-b border-meet-divider flex items-center justify-between">
        <h3 className="font-medium text-white text-base">Chat</h3>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-[11px] border-meet-divider text-meet-subtext">
            {participantType === 'host' ? 'Host' : participantType === 'cohost' ? 'Co-host' : 'Participant'}
          </Badge>
        </div>
      </div>

      <ScrollArea className="flex-1 overflow-y-auto p-3 space-y-3">
        {loading ? (
          <div className="flex items-center justify-center h-full" role="status" aria-label="Loading messages">
            <Loader2 className="h-6 w-6 animate-spin text-meet-subtext" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-meet-subtext px-4 text-center" role="status">
            <MessageSquare className="h-12 w-12 mb-2 opacity-50" aria-hidden />
            <p className="text-sm text-white font-medium">No messages yet</p>
            <p className="text-xs mt-1">Messages from everyone in the meeting appear here.</p>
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

      <Separator className="bg-meet-divider" />

      {!allowChat && (
        <div className="px-3 pt-3">
          <p className="text-xs text-meet-yellow bg-meet-yellow/10 border border-meet-yellow/30 rounded-lg px-3 py-2">
            Chat is disabled by the host for this meeting.
          </p>
        </div>
      )}
      <div className="p-3 relative">
        {showEmojiPicker && (
          <div className="absolute bottom-full left-3 mb-2 p-2 bg-meet-elevated rounded-2xl border border-meet-divider shadow-lg z-10 max-w-[calc(100%-1.5rem)]">
            <div className="grid grid-cols-6 gap-1">
              {EMOJIS.map(emoji => (
                <button
                  key={emoji}
                  type="button"
                  aria-label={`Insert emoji ${emoji}`}
                  onClick={() => {
                    setNewMessage(prev => prev + emoji);
                    setShowEmojiPicker(false);
                  }}
                  className="min-h-11 min-w-11 text-2xl hover:bg-meet-tile rounded-full flex items-center justify-center"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        )}
        <form onSubmit={handleSendMessage} className="flex items-end gap-2">
          <div className="relative flex-1 min-w-0">
            <Input
              value={newMessage}
              onChange={e => setNewMessage(e.target.value)}
              placeholder={allowChat ? 'Send a message to everyone' : 'Chat is disabled'}
              aria-label="Message"
              className="pr-12 min-h-11 rounded-full bg-meet-elevated border-meet-divider text-white placeholder-meet-subtext"
              disabled={sending || !allowChat}
            />
            <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                className="min-h-11 min-w-11 rounded-full text-meet-subtext hover:text-white flex items-center justify-center"
                aria-label="Add emoji"
                aria-expanded={showEmojiPicker}
              >
                <Smile className="h-5 w-5" />
              </button>
            </div>
          </div>
          <Button
            type="submit"
            disabled={!newMessage.trim() || sending || !allowChat}
            className="min-h-11 min-w-11 h-11 w-11 rounded-full bg-meet-blue hover:bg-meet-blue-hover shrink-0"
            aria-label="Send message"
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
    <div className={`group flex gap-2 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
      <Avatar className="h-8 w-8 flex-shrink-0">
        <AvatarFallback className="bg-meet-tile text-white text-xs font-medium">
          {(isOwn ? participantName : message.senderName || '?').charAt(0).toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <div className={`max-w-[75%] min-w-0 ${isOwn ? 'text-right' : 'text-left'}`}>
        {!isOwn && (
          <p className="text-xs text-meet-subtext mb-1 ml-1 truncate">{message.senderName}</p>
        )}
        <div
          className={`inline-flex items-start gap-1 ${isOwn ? 'flex-row-reverse' : ''}`}
        >
          <div
            className={`inline-block px-3 py-2 rounded-2xl text-left cursor-context-menu ${
              isOwn
                ? 'bg-meet-blue text-white rounded-tr-none'
                : 'bg-meet-elevated text-white rounded-tl-none'
            }`}
            onContextMenu={e => {
              e.preventDefault();
              setShowReactionPicker(v => !v);
            }}
            title="Right-click to react"
          >
            <p className="text-sm whitespace-pre-wrap break-words">{message.message}</p>
            <p className="text-[11px] opacity-70 mt-1">
              {format(new Date(message.createdAt), 'h:mm a')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowReactionPicker(v => !v)}
            className="min-h-9 min-w-9 shrink-0 rounded-full text-meet-subtext hover:text-white hover:bg-meet-elevated flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100 transition-opacity"
            aria-label={`React to ${message.senderName}'s message`}
            aria-expanded={showReactionPicker}
            title="React"
          >
            <Smile className="h-4 w-4" />
          </button>
        </div>
        {showReactionPicker && (
          <div className={`flex flex-wrap gap-1 mt-1.5 ${isOwn ? 'justify-end' : 'justify-start'}`} role="group" aria-label="Choose a reaction">
            {EMOJIS.slice(0, 6).map(emoji => (
              <button
                key={emoji}
                type="button"
                onClick={() => addReaction(emoji)}
                aria-label={`React with ${emoji}`}
                className="min-h-11 min-w-11 text-lg bg-meet-elevated rounded-full hover:bg-meet-tile flex items-center justify-center"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
        {Object.keys(reactions).length > 0 && (
          <div className={`flex flex-wrap gap-1 mt-1.5 ${isOwn ? 'justify-end' : 'justify-start'}`}>
            {Object.entries(reactions).map(([emoji, count]) => (
              <button
                key={emoji}
                type="button"
                onClick={() => addReaction(emoji)}
                className="min-h-9 px-3 text-sm bg-meet-elevated border border-meet-divider rounded-full hover:bg-meet-tile"
                title="Click to toggle your reaction"
                aria-label={`${emoji}, ${count} reaction${count === 1 ? '' : 's'}. Activate to toggle.`}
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
