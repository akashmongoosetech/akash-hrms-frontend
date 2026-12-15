import { useState, useEffect, useCallback } from 'react';
import API from '@/utils/api';
import { getMeetingSocket } from '@/utils/meetingSocket';
import { Meeting, MeetingParticipant, MeetingMessage } from '../types/meeting';

const participantKey = (p: any) => p?.participantId || p?._id;
const normalizeParticipant = (p: any): MeetingParticipant => ({
  ...p,
  _id: p._id || p.participantId,
  displayName: p.displayName || p.guestName || 'Participant',
});

// Data hook for meeting REST endpoints. Meeting-scoped realtime events live
// on the '/meeting' socket namespace (created by MeetingRoom), so listeners
// attach to that socket when it exists instead of the global app socket.
export const useMeeting = (meetingId?: string) => {
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [participants, setParticipants] = useState<MeetingParticipant[]>([]);
  const [messages, setMessages] = useState<MeetingMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [localParticipant, setLocalParticipant] = useState<MeetingParticipant | null>(null);

  const fetchMeeting = useCallback(async () => {
    if (!meetingId) return;
    setLoading(true);
    try {
      const response = await API.get(`/meetings/${meetingId}`);
      setMeeting(response.data.meeting);
      setError(null);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load meeting');
    } finally {
      setLoading(false);
    }
  }, [meetingId]);

  const fetchParticipants = useCallback(async () => {
    if (!meetingId) return;
    try {
      const response = await API.get(`/meetings/${meetingId}/participants`);
      setParticipants((response.data.participants || []).map(normalizeParticipant));
    } catch (err) {
      console.error('Error fetching participants:', err);
    }
  }, [meetingId]);

  const fetchMessages = useCallback(async () => {
    if (!meetingId) return;
    try {
      const response = await API.get(`/meetings/${meetingId}/messages`);
      setMessages(response.data.messages || []);
    } catch (err) {
      console.error('Error fetching messages:', err);
    }
  }, [meetingId]);

  useEffect(() => {
    fetchMeeting();
    fetchParticipants();
    fetchMessages();

    const socket = getMeetingSocket();
    if (!socket) return;

    const handleParticipantJoined = (data: any) => {
      const normalized = normalizeParticipant(data);
      setParticipants(prev => [...prev.filter(p => participantKey(p) !== participantKey(normalized)), normalized]);
    };
    const handleParticipantLeft = (data: any) => {
      const key = data.participantId || data._id;
      setParticipants(prev => prev.filter(p => participantKey(p) !== key));
    };
    const handleParticipantAudioChanged = (data: any) => {
      setParticipants(prev => prev.map(p =>
        participantKey(p) === (data.participantId || data._id) ? { ...p, microphoneState: data.microphoneState } : p
      ));
    };
    const handleParticipantVideoChanged = (data: any) => {
      setParticipants(prev => prev.map(p =>
        participantKey(p) === (data.participantId || data._id) ? { ...p, cameraState: data.cameraState } : p
      ));
    };
    const handleScreenShareStarted = (data: any) => {
      setParticipants(prev => prev.map(p =>
        participantKey(p) === (data.participantId || data._id) ? { ...p, screenShareState: true } : p
      ));
    };
    const handleScreenShareStopped = (data: any) => {
      setParticipants(prev => prev.map(p =>
        participantKey(p) === (data.participantId || data._id) ? { ...p, screenShareState: false } : p
      ));
    };
    const handleChatMessage = (data: any) => {
      setMessages(prev => (prev.some(m => m._id === data._id) ? prev : [...prev, data]));
    };
    const handleHostChanged = (data: any) => {
      setParticipants(prev => prev.map(p => {
        const key = participantKey(p);
        if (key === data.newHostId) return { ...p, participantType: 'host' as const };
        if (key === data.previousHostId) return { ...p, participantType: 'cohost' as const };
        return p;
      }));
    };
    const handleCohostChanged = (data: any) => {
      setParticipants(prev => prev.map(p =>
        participantKey(p) === (data.participantId || data._id) ? { ...p, participantType: data.participantType } : p
      ));
    };
    const handleMeetingEnded = () => {
      setMeeting(prev => prev ? { ...prev, status: 'ended' } : null);
    };
    const handleMeetingLocked = (data: any) => {
      setMeeting(prev => prev ? { ...prev, settings: { ...prev.settings, lockMeeting: data.locked } } : null);
    };
    const handleSettingsUpdated = (data: any) => {
      setMeeting(prev => prev ? { ...prev, settings: data.settings } : null);
    };
    const handleModerated = (data: any) => {
      setParticipants(prev => prev.map(p =>
        participantKey(p) === (data.participantId || data._id) ? { ...p, ...data } : p
      ));
    };

    socket.on('meeting:participant-joined', handleParticipantJoined);
    socket.on('meeting:participant-left', handleParticipantLeft);
    socket.on('meeting:participant-audio-changed', handleParticipantAudioChanged);
    socket.on('meeting:participant-video-changed', handleParticipantVideoChanged);
    socket.on('meeting:screen-share:started', handleScreenShareStarted);
    socket.on('meeting:screen-share:stopped', handleScreenShareStopped);
    socket.on('meeting:chat:message', handleChatMessage);
    socket.on('meeting:host-changed', handleHostChanged);
    socket.on('meeting:cohost-changed', handleCohostChanged);
    socket.on('meeting:ended', handleMeetingEnded);
    socket.on('meeting:locked', handleMeetingLocked);
    socket.on('meeting:settings:updated', handleSettingsUpdated);
    socket.on('meeting:participant-moderated', handleModerated);

    return () => {
      socket.off('meeting:participant-joined', handleParticipantJoined);
      socket.off('meeting:participant-left', handleParticipantLeft);
      socket.off('meeting:participant-audio-changed', handleParticipantAudioChanged);
      socket.off('meeting:participant-video-changed', handleParticipantVideoChanged);
      socket.off('meeting:screen-share:started', handleScreenShareStarted);
      socket.off('meeting:screen-share:stopped', handleScreenShareStopped);
      socket.off('meeting:chat:message', handleChatMessage);
      socket.off('meeting:host-changed', handleHostChanged);
      socket.off('meeting:cohost-changed', handleCohostChanged);
      socket.off('meeting:ended', handleMeetingEnded);
      socket.off('meeting:locked', handleMeetingLocked);
      socket.off('meeting:settings:updated', handleSettingsUpdated);
      socket.off('meeting:participant-moderated', handleModerated);
    };
  }, [meetingId, fetchMeeting, fetchParticipants, fetchMessages]);

  const joinMeeting = async (data: { name?: string; isGuest?: boolean; accessToken?: string }) => {
    const response = await API.post(`/meetings/${meetingId}/join`, data);
    if (response.data.participant) setLocalParticipant(normalizeParticipant(response.data.participant));
    return response.data;
  };

  const leaveMeeting = async (participantToken: string, opts?: { participantId?: string; name?: string }) => {
    await API.post(`/meetings/${meetingId}/leave`, {
      participantToken,
      participantId: opts?.participantId,
      name: opts?.name,
    });
  };

  const emit = (event: string, payload?: any) => {
    const socket = getMeetingSocket();
    if (socket) socket.emit(event, payload);
  };

  const sendMessage = (message: string, messageType = 'text') => emit('meeting:chat:send', { message, messageType });
  const toggleAudio = (enabled: boolean) => emit('meeting:toggle-audio', { enabled });
  const toggleVideo = (enabled: boolean) => emit('meeting:toggle-video', { enabled });
  const startScreenShare = () => emit('meeting:screen-share:start');
  const stopScreenShare = () => emit('meeting:screen-share:stop');
  const moderateParticipant = (targetParticipantId: string, action: string) =>
    emit('meeting:moderate', { targetParticipantId, action });
  const transferHost = (targetParticipantId: string) => emit('meeting:transfer-host', { targetParticipantId });
  const manageCohost = (targetParticipantId: string, action: 'promote' | 'demote') =>
    emit('meeting:cohost', { targetParticipantId, action });
  const lockMeeting = (lock: boolean) => emit('meeting:lock', { lock });
  const updateSettings = (settings: any) => emit('meeting:settings:update', settings);

  return {
    meeting,
    participants,
    messages,
    loading,
    error,
    localParticipant,
    setLocalParticipant,
    joinMeeting,
    leaveMeeting,
    sendMessage,
    toggleAudio,
    toggleVideo,
    startScreenShare,
    stopScreenShare,
    moderateParticipant,
    transferHost,
    manageCohost,
    lockMeeting,
    updateSettings,
    refresh: () => {
      fetchMeeting();
      fetchParticipants();
      fetchMessages();
    },
  };
};
