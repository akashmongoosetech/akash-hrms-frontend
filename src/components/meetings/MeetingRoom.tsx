import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Monitor,
  MonitorX,
  MessageSquare,
  Users,
  Settings,
  MoreHorizontal,
  LayoutGrid,
  LayoutDashboard,
  Phone,
  Volume2,
  VolumeX,
  SwitchCamera,
  Copy,
  Share2,
  ChevronDown,
  ChevronUp,
  X,
  CheckCircle,
  AlertCircle,
  Wifi,
  WifiOff,
  SignalHigh,
  SignalMedium,
  SignalLow,
  SignalZero,
  Hand,
  Maximize2,
  Minimize2,
  Smile,
  Activity,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import type { Socket } from 'socket.io-client';
import { useToast } from '../../hooks/use-toast';
import Toaster from '@/components/common/Toaster';
import API from '../../utils/api';
import { format } from 'date-fns';
import { useMediasoup } from '../../hooks/useMediasoup';
import { ChatPanel } from './ChatPanel';
import { ParticipantsPanel } from './ParticipantsPanel';
import { SettingsPanel } from './SettingsPanel';
import {
  createMeetingSocket,
  createMediasoupSocket,
  getMeetingSocket,
  getMediasoupSocket,
  disconnectAllMeetingSockets,
} from '../../utils/meetingSocket';

interface Participant {
  participantId: string;
  userId: string | null;
  guestName: string | null;
  participantType: 'host' | 'cohost' | 'participant' | 'guest';
  displayName: string;
  photo: string | null;
  microphoneState: boolean;
  cameraState: boolean;
  screenShareState: boolean;
  raisedHand?: boolean;
  connectionState: 'connecting' | 'connected' | 'disconnected' | 'failed' | 'reconnecting';
  settings: any;
  isLocal?: boolean;
  stream?: MediaStream;
  screenStream?: MediaStream;
  audioLevel?: number;
}

interface MeetingRoomProps {
  meeting: any;
  participant: any;
  participantToken: string;
  iceServers: any;
  mediaPrefs?: { micEnabled: boolean; cameraEnabled: boolean };
}

export const MeetingRoom: React.FC<MeetingRoomProps> = ({
  meeting,
  participant,
  participantToken,
  iceServers,
  mediaPrefs,
}) => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [participants, setParticipants] = useState<Map<string, Participant>>(new Map());
  const [localParticipant, setLocalParticipant] = useState<Participant | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [participantsOpen, setParticipantsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  // Local copy of meeting settings so inbound `meeting:settings:updated`
  // broadcasts can resync the settings panel (prop itself never changes).
  const [meetingState, setMeetingState] = useState(meeting);
  const [screenSharing, setScreenSharing] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'speaker'>('grid');
  const [meetingDuration, setMeetingDuration] = useState(0);
  const [connectionQuality, setConnectionQuality] = useState<'excellent' | 'good' | 'poor' | 'disconnected'>('excellent');
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
  const [meetingEnded, setMeetingEnded] = useState(false);
  const [socketConnected, setSocketConnected] = useState(true);
  const [unreadChat, setUnreadChat] = useState(0);
  const chatOpenRef = useRef(false);
  const [raisedHand, setRaisedHand] = useState(false);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [showReactionBar, setShowReactionBar] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<Array<{ id: number; emoji: string; name: string }>>([]);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => { chatOpenRef.current = chatOpen; }, [chatOpen]);
  useEffect(() => { if (chatOpen) setUnreadChat(0); }, [chatOpen]);
  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const screenVideoRef = useRef<HTMLVideoElement>(null);

  // Create sockets once (state initializers, not refs read during render).
  const [meetingSocket, setMeetingSocket] = useState<Socket>(() =>
    createMeetingSocket(meeting._id, participantToken, participant._id)
  );

  // Self-healing: a meeting socket whose first handshake stalls (observed in
  // real browsers: neither connects nor errors) is recreated with the
  // alternate transport order until connected.
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled || meetingSocket.connected) return;
      console.warn('[meeting socket] not connected after 8s; recreating');
      meetingSocket.disconnect();
      setMeetingSocket(createMeetingSocket(meeting._id, participantToken, participant._id, ['websocket', 'polling']));
    }, 8000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [meetingSocket, meeting._id, participantToken, participant._id]);
  const [mediasoupSocket, setMediasoupSocket] = useState<Socket>(() =>
    createMediasoupSocket(meeting._id, participantToken, participant._id)
  );
  const meetingSocketRef = useRef<Socket | null>(meetingSocket);

  useEffect(() => {
    meetingSocketRef.current = meetingSocket;
  }, [meetingSocket]);

  useEffect(() => {
    return () => { meetingSocket.disconnect(); };
  }, [meetingSocket]);

  useEffect(() => {
    return () => { mediasoupSocket.disconnect(); };
  }, [mediasoupSocket]);

  const [waitingParticipants, setWaitingParticipants] = useState<Participant[]>([]);
  const producerOwnerRef = useRef<Map<string, string>>(new Map());
  const pendingTracksRef = useRef<Map<string, MediaStreamTrack[]>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);

  const attachTracksToParticipant = useCallback((participantId: string, tracks: MediaStreamTrack[]) => {
    setParticipants(prev => {
      const next = new Map(prev);
      const existing = next.get(participantId);
      console.info(`[attach] participant=${participantId} kind=${tracks.map(t => t.kind).join('+')} existing=${!!existing} streamTracks=${existing?.stream?.getTracks().length || 0}`);
      if (!existing) {
        const queued = pendingTracksRef.current.get(participantId) || [];
        pendingTracksRef.current.set(participantId, [...queued, ...tracks]);
        return prev;
      }
      const merged = new MediaStream(existing.stream ? existing.stream.getTracks() : []);
      for (const track of [...merged.getTracks(), ...tracks]) {
        if (!merged.getTracks().some(t => t.id === track.id)) merged.addTrack(track);
      }
      next.set(participantId, { ...existing, stream: merged });
      return next;
    });
  }, []);

  const [screenStreams, setScreenStreams] = useState<Map<string, MediaStream>>(new Map());

  const stoppedScreensRef = useRef<Set<string>>(new Set());

  const handleNewConsumer = useCallback((producerId: string, consumer: any, producerParticipantId?: string, _kind?: string, appData?: any) => {
    const ownerId = producerParticipantId || producerOwnerRef.current.get(producerId);
    if (!ownerId) return;
    producerOwnerRef.current.set(producerId, ownerId);
    if (appData?.kind === 'screen') {
      // Screen producers (video + optional system audio) go to a dedicated
      // map so the shared screen replaces (rather than mixes with) camera.
      setScreenStreams(prev => {
        const next = new Map(prev);
        const existing = next.get(ownerId);
        const merged = existing ? new MediaStream(existing.getTracks()) : new MediaStream();
        if (!merged.getTracks().some(t => t.id === consumer.track.id)) merged.addTrack(consumer.track);
        next.set(ownerId, merged);
        return next;
      });
      consumer.track.addEventListener('ended', () => {
        setScreenStreams(prev => {
          const cur = prev.get(ownerId);
          if (!cur || !cur.getTracks().every(t => t.readyState === 'ended')) return prev;
          const next = new Map(prev);
          next.delete(ownerId);
          return next;
        });
      });
      return;
    }
    attachTracksToParticipant(ownerId, [consumer.track]);
  }, [attachTracksToParticipant]);

  // Initialize mediasoup hook
  const {
    device,
    producerTransport,
    consumerTransports,
    producers,
    consumers,
    joinRoom,
    leaveRoom,
    produce,
    consume,
    closeProducer,
    toggleProducer,
    getDevice,
    isProducerTransportReady,
    connectionState,
  } = useMediasoup({
    meetingId: meeting._id,
    participantToken,
    participantId: participant._id,
    iceServers,
    socket: mediasoupSocket,
    onConsumer: handleNewConsumer,
  });

  // Initialize local participant
  useEffect(() => {
    const local: Participant = {
      participantId: participant._id,
      userId: participant.userId,
      guestName: participant.guestName,
      participantType: participant.participantType,
      displayName: participant.displayName,
      photo: participant.photo,
      microphoneState: participant.microphoneState,
      cameraState: participant.cameraState,
      screenShareState: false,
      connectionState: 'connected',
      settings: participant.settings,
      isLocal: true,
    };
    setLocalParticipant(local);
    setParticipants(prev => new Map(prev).set(participant._id, local));
  }, [participant]);

  const setLocalStreamEverywhere = useCallback((stream: MediaStream | undefined) => {
    localStreamRef.current = stream || null;
    setLocalParticipant(prev => (prev ? { ...prev, stream } : prev));
    setParticipants(prev => {
      const next = new Map(prev);
      const local = next.get(participant._id);
      if (local) next.set(participant._id, { ...local, stream });
      return next;
    });
  }, [participant._id]);

  // Seed participant + waiting lists from REST on mount. Socket events are
  // the live channel, but a host who enters the room AFTER someone started
  // waiting would otherwise never see them (the socket event already fired).
  const fetchParticipantsFromApi = useCallback(async () => {
    // Guests have no HRMS JWT: this endpoint would 401, and the global API
    // interceptor treats 401 as session expiry (redirect to /login). Guests
    // rely on socket-seeded participant lists instead.
    if (!localStorage.getItem('token')) return;
    try {
      const res = await API.get(`/meetings/${meeting._id}/participants`);
      const list = res.data.participants || [];
      const toParticipant = (p: any): Participant => ({
        ...p,
        participantId: p.participantId || p._id,
        displayName: p.displayName || p.guestName || 'Participant',
        photo: p.photo || null,
        settings: p.settings,
        isLocal: (p.participantId || p._id) === participant._id,
      });
      setWaitingParticipants(list.filter((p: any) => !p.joinedAt && !p.leftAt).map(toParticipant));
      setParticipants(prev => {
        const next = new Map(prev);
        for (const raw of list.filter((p: any) => p.joinedAt && !p.leftAt)) {
          const entry = toParticipant(raw);
          if (!next.has(entry.participantId)) next.set(entry.participantId, entry);
        }
        return next;
      });
    } catch {
      // Guests have no HRMS JWT for this endpoint; socket seeding still applies.
    }
  }, [meeting._id, participant._id]);

  useEffect(() => {
    fetchParticipantsFromApi();
    // Host/co-host reconciliation: if a realtime event is ever missed
    // (transport stall, tab sleep), the waiting list converges from REST
    // within seconds instead of stranding join requests indefinitely.
    if (participant.participantType === 'host' || participant.participantType === 'cohost') {
      const timer = setInterval(fetchParticipantsFromApi, 5000);
      return () => clearInterval(timer);
    }
  }, [fetchParticipantsFromApi, participant.participantType]);

  // Join the media room, then publish local mic/camera (respecting the
  // pre-join toggles and the meeting's mute/video-on-entry settings).
  const mediaStartedRef = useRef(false);
  useEffect(() => {
    if (mediaStartedRef.current) return;
    mediaStartedRef.current = true;
    let cancelled = false;
    (async () => {
      let joined = false;
      let lastErr: any = null;
      let currentSocket = mediasoupSocket;
      for (let attempt = 1; attempt <= 4 && !cancelled; attempt++) {
        try {
          await joinRoom();
          joined = true;
          break;
        } catch (err) {
          lastErr = err;
          console.error(`Mediasoup join attempt ${attempt} failed:`, err);
          if (attempt < 4) {
            // A stalled handshake socket rarely recovers via internal
            // reconnection; a fresh socket (alternating transport order)
            // reliably unsticks it.
            console.warn('[mediasoup] recreating socket with alternate transport');
            currentSocket.disconnect();
            currentSocket = createMediasoupSocket(
              meeting._id,
              participantToken,
              participant._id,
              attempt % 2 === 1 ? ['websocket', 'polling'] : ['polling', 'websocket']
            );
            setMediasoupSocket(currentSocket);
            await new Promise(r => setTimeout(r, 800));
          }
        }
      }
      if (!joined && !cancelled) {
        toast({
          title: 'Media unavailable',
          description: `Audio/video could not be connected (${lastErr?.message || 'unknown error'}). You can still use chat and participants — toggling mic/camera will retry.`,
          variant: 'destructive',
        });
      }
      if (cancelled) return;
      // Lobby toggles are authoritative (they were sent to the backend at
      // join and stored on the participant record); fall back to the record
      // state only when no lobby prefs were passed.
      const wantMic = mediaPrefs?.micEnabled ?? participant.microphoneState !== false;
      const wantCamera = mediaPrefs?.cameraEnabled ?? participant.cameraState !== false;
      if (!wantMic && !wantCamera) return;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: wantMic,
          video: wantCamera,
        });
        if (cancelled) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        setLocalStreamEverywhere(stream);
        if (wantMic && stream.getAudioTracks().length) {
          await produce(stream, 'audio').catch(e => console.error('Audio produce failed:', e));
        }
        if (wantCamera && stream.getVideoTracks().length) {
          await produce(stream, 'video').catch(e => console.error('Video produce failed:', e));
        }
      } catch (err) {
        console.error('Local media access failed:', err);
        toast({
          title: 'Camera/mic unavailable',
          description: 'Browser blocked media access. Check permissions and try toggling mic/camera.',
          variant: 'destructive',
        });
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joinRoom]);

  // Mediasoup reconnect recovery: after a transport drop + reconnect,
  // rejoin the media room and re-publish local mic/camera/screen tracks
  // (the server cleans up this participant's producers on disconnect).
  const mediasoupWasConnectedRef = useRef(false);
  const localScreenStream = localParticipant?.screenStream;
  useEffect(() => {
    const onConnect = () => {
      if (!mediasoupWasConnectedRef.current) {
        mediasoupWasConnectedRef.current = true;
        return;
      }
      (async () => {
        try {
          await joinRoom();
        } catch (err) {
          console.error('Mediasoup rejoin after reconnect failed:', err);
          return;
        }
        const stream = localStreamRef.current;
        if (stream?.getAudioTracks().length) await produce(stream, 'audio').catch(() => {});
        if (stream?.getVideoTracks().length) await produce(stream, 'video').catch(() => {});
        if (localScreenStream?.getVideoTracks().length) await produce(localScreenStream, 'screen').catch(() => {});
        if (localScreenStream?.getAudioTracks().length) await produce(localScreenStream, 'screenAudio').catch(() => {});
      })();
    };
    mediasoupSocket.on('connect', onConnect);
    return () => { mediasoupSocket.off('connect', onConnect); };
  }, [mediasoupSocket, joinRoom, produce, localScreenStream]);

  // Duration timer
  useEffect(() => {
    if (meeting.startedAt) {
      const startTime = new Date(meeting.startedAt).getTime();
      const interval = setInterval(() => {
        setMeetingDuration(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [meeting.startedAt]);

  // Handle incoming socket events for participant updates
  useEffect(() => {
    const handleParticipantJoined = (data: any) => {
      const pid = data.participantId || data._id;
      console.info(`[joined] participant=${pid} cam=${data.cameraState}`);
      setParticipants(prev => {
        const next = new Map(prev);
        const existing = next.get(pid);
        const p: Participant = {
          ...data,
          participantId: pid,
          displayName: data.displayName || data.guestName || 'Participant',
          isLocal: pid === participant._id,
          // Preserve an already-attached media stream across rejoin events:
          // a reconnect broadcast must never wipe live tracks.
          stream: existing?.stream,
          raisedHand: existing?.raisedHand ?? data.raisedHand,
        };
        const queued = pendingTracksRef.current.get(pid);
        if (queued?.length) {
          const merged = new MediaStream(existing?.stream ? existing.stream.getTracks() : []);
          for (const t of queued) if (!merged.getTracks().some(x => x.id === t.id)) merged.addTrack(t);
          p.stream = merged;
          pendingTracksRef.current.delete(pid);
        }
        next.set(pid, p);
        return next;
      });
      setWaitingParticipants(prev => prev.filter(w => w.participantId !== pid));
    };

    const handleMeetingJoined = (data: any) => {
      if (Array.isArray(data.participants)) {
        setParticipants(prev => {
          const next = new Map(prev);
          for (const raw of data.participants) {
            const pid = raw.participantId || raw._id;
            if (!pid || next.has(pid)) continue;
            const entry: Participant = {
              ...raw,
              participantId: pid,
              displayName: raw.displayName || raw.guestName || 'Participant',
              isLocal: pid === participant._id,
            };
            const queued = pendingTracksRef.current.get(pid);
            if (queued?.length) {
              entry.stream = new MediaStream(queued);
              pendingTracksRef.current.delete(pid);
            }
            next.set(pid, entry);
          }
          return next;
        });
      }
    };

    const handleParticipantWaiting = (data: any) => {
      const pid = data.participantId || data._id;
      if (!pid) return;
      setWaitingParticipants(prev => {
        if (prev.some(w => w.participantId === pid)) return prev;
        return [...prev, {
          ...data,
          participantId: pid,
          displayName: data.displayName || data.guestName || 'Participant',
          isLocal: false,
        }];
      });
    };

    const handleAdmittedToRoom = (data: any) => {
      const pid = data.participantId || data._id;
      if (!pid) return;
      setWaitingParticipants(prev => prev.filter(w => w.participantId !== pid));
      setParticipants(prev => {
        if (prev.has(pid)) return prev;
        const next = new Map(prev);
        const entry: Participant = {
          ...data,
          participantId: pid,
          displayName: data.displayName || data.guestName || 'Participant',
          microphoneState: data.microphoneState ?? false,
          cameraState: data.cameraState ?? false,
          screenShareState: data.screenShareState ?? false,
          connectionState: 'connected',
          isLocal: pid === participant._id,
        };
        const queued = pendingTracksRef.current.get(pid);
        if (queued?.length) {
          entry.stream = new MediaStream(queued);
          pendingTracksRef.current.delete(pid);
          console.info(`[attach] drained ${queued.length} queued track(s) for ${pid} via admitted`);
        }
        next.set(pid, entry);
        return next;
      });
    };

    const handleParticipantLeft = (data: any) => {
      console.info(`[left] participant=${data.participantId}`);
      setScreenStreams(prev => {
        const next = new Map(prev);
        next.delete(data.participantId);
        return next;
      });
      // Retain the entry (marked disconnected, media cleared) instead of
      // deleting it: transient disconnect/reconnect cycles must not destroy
      // participant state or cause tile/stream churn. The entry is removed
      // only when the meeting ends or the local user leaves.
      setParticipants(prev => {
        const next = new Map(prev);
        const p = next.get(data.participantId);
        if (p) {
          next.set(data.participantId, {
            ...p,
            connectionState: 'disconnected',
            stream: undefined,
            screenStream: undefined,
            screenShareState: false,
            raisedHand: false,
          });
        }
        return next;
      });
    };

    const handleParticipantAudioChanged = (data: any) => {
      setParticipants(prev => {
        const next = new Map(prev);
        const p = next.get(data.participantId);
        if (p) {
          next.set(data.participantId, { ...p, microphoneState: data.microphoneState });
        }
        return next;
      });
    };

    const handleParticipantVideoChanged = (data: any) => {
      setParticipants(prev => {
        const next = new Map(prev);
        const p = next.get(data.participantId);
        if (p) {
          next.set(data.participantId, { ...p, cameraState: data.cameraState });
        }
        return next;
      });
    };

    const handleScreenShareStarted = (data: any) => {
      stoppedScreensRef.current.delete(data.participantId);
      setParticipants(prev => {
        const next = new Map(prev);
        const p = next.get(data.participantId);
        if (p) {
          next.set(data.participantId, { ...p, screenShareState: true });
        }
        return next;
      });
    };

    const handleScreenShareStopped = (data: any) => {
      stoppedScreensRef.current.add(data.participantId);
      setParticipants(prev => {
        const next = new Map(prev);
        const p = next.get(data.participantId);
        if (p) {
          next.set(data.participantId, { ...p, screenShareState: false });
        }
        return next;
      });
      setScreenStreams(prev => {
        const next = new Map(prev);
        next.delete(data.participantId);
        return next;
      });
    };

    const handleHostChanged = (data: any) => {
      setParticipants(prev => {
        const next = new Map(prev);
        const newHost = next.get(data.newHostId);
        if (newHost) {
          next.set(data.newHostId, { ...newHost, participantType: 'host' });
        }
        const prevHost = next.get(data.previousHostId);
        if (prevHost) {
          next.set(data.previousHostId, { ...prevHost, participantType: 'cohost' });
        }
        return next;
      });
      // Keep the local role in sync so End/Leave affordances stay correct.
      setLocalParticipant(curr => {
        if (!curr) return curr;
        if (curr.participantId === data.newHostId) return { ...curr, participantType: 'host' };
        if (curr.participantId === data.previousHostId) return { ...curr, participantType: 'cohost' };
        return curr;
      });
    };

    const handleCohostChanged = (data: any) => {
      const pid = data.participantId || data._id;
      setParticipants(prev => {
        const next = new Map(prev);
        const p = next.get(pid);
        if (p && p.participantType !== 'host') {
          next.set(pid, { ...p, participantType: data.participantType });
        }
        return next;
      });
      setLocalParticipant(curr => {
        if (curr && curr.participantId === pid && curr.participantType !== 'host') {
          return { ...curr, participantType: data.participantType };
        }
        return curr;
      });
    };

    const handleSettingsUpdated = (data: any) => {
      if (data?.settings) {
        setMeetingState((prev: any) => ({ ...prev, settings: data.settings }));
      }
    };

    const handleMeetingLocked = (data: any) => {
      setMeetingState((prev: any) => ({
        ...prev,
        settings: { ...(prev?.settings || {}), lockMeeting: !!data?.locked },
      }));
      toast({
        title: data?.locked ? 'Meeting locked' : 'Meeting unlocked',
        description: data?.locked ? 'New participants can no longer join.' : 'New participants can join again.',
      });
    };

    // Targeted moderation aimed at this client (mute / camera / remove).
    const handleModerated = (data: any) => {
      const action = data?.action;
      if (action === 'mute') {
        localStreamRef.current?.getAudioTracks().forEach(t => { t.enabled = false; });
        setLocalParticipant(curr => (curr ? { ...curr, microphoneState: false } : curr));
        toast({ title: 'You were muted by the host' });
      } else if (action === 'unmute') {
        setLocalParticipant(curr => (curr ? { ...curr, microphoneState: true } : curr));
      } else if (action === 'disable_camera') {
        localStreamRef.current?.getVideoTracks().forEach(t => { t.enabled = false; });
        setLocalParticipant(curr => (curr ? { ...curr, cameraState: false } : curr));
        toast({ title: 'Your camera was turned off by the host' });
      } else if (action === 'enable_camera') {
        setLocalParticipant(curr => (curr ? { ...curr, cameraState: true } : curr));
      } else if (action === 'remove') {
        toast({ title: 'You were removed from the meeting', variant: 'destructive' });
        // Inline teardown (finishAndNavigate is declared below this effect).
        void (async () => {
          try { await leaveRoom(); } catch { /* noop */ }
          localStreamRef.current?.getTracks().forEach(t => t.stop());
          disconnectAllMeetingSockets();
          navigate(localStorage.getItem('token') ? '/meetings' : '/');
        })();
      }
    };

    // Server-side permission denials (unmute/camera/share/chat). Roll back the
    // optimistic local toggle so the toolbar never lies about device state.
    const handleMeetingError = (data: any) => {
      const code = data?.code || '';
      if (code === 'unmute_denied') {
        localStreamRef.current?.getAudioTracks().forEach(t => { t.enabled = false; });
        setLocalParticipant(curr => (curr ? { ...curr, microphoneState: false } : curr));
      } else if (code === 'camera_denied') {
        localStreamRef.current?.getVideoTracks().forEach(t => { t.enabled = false; });
        setLocalParticipant(curr => (curr ? { ...curr, cameraState: false } : curr));
      } else if (code === 'screen_share_denied' || code === 'screen_share_busy') {
        setScreenSharing(false);
      }
      const messages: Record<string, string> = {
        unmute_denied: 'The host has disabled unmuting for you.',
        camera_denied: 'The host has disabled camera for you.',
        screen_share_denied: 'Screen sharing is not allowed for you right now.',
        screen_share_busy: 'Someone else is already sharing their screen.',
        chat_denied: 'Chat is disabled by the host for this meeting.',
        unauthorized: 'You do not have permission to do that.',
      };
      toast({
        title: 'Not allowed',
        description: messages[code] || data?.message || 'That action was not allowed.',
        variant: 'destructive',
      });
    };

    const handleMeetingEnded = (data: any) => {
      toast({
        title: 'Meeting Ended',
        description: data.reason === 'host_ended' ? 'The host ended the meeting' : 'Meeting ended',
      });
      setMeetingEnded(true);
    };

    const handleParticipantHand = (data: any) => {
      const pid = data.participantId || data._id;
      setParticipants(prev => {
        const next = new Map(prev);
        const p = next.get(pid);
        if (p) next.set(pid, { ...p, raisedHand: data.raisedHand });
        return next;
      });
      setLocalParticipant(curr => (curr && curr.participantId === pid ? { ...curr, raisedHand: data.raisedHand } : curr));
      if (pid === participant._id) setRaisedHand(!!data.raisedHand);
    };

    const handleReactionReceived = (data: any) => {
      const id = Date.now() + Math.random();
      setFloatingReactions(prev => [...prev.slice(-5), { id, emoji: data.emoji, name: data.displayName || 'Participant' }]);
      setTimeout(() => setFloatingReactions(prev => prev.filter(r => r.id !== id)), 3500);
    };

    const handleParticipantModerated = (data: any) => {
      setParticipants(prev => {
        const next = new Map(prev);
        const p = next.get(data.participantId);
        if (p) {
          next.set(data.participantId, { ...p, ...data });
        }
        return next;
      });
    };

    const handleChatMessage = (data: any) => {
      // Messages render in ChatPanel; here we only track unread state.
      if (!chatOpenRef.current && String(data.participantId) !== String(participant._id)) {
        setUnreadChat(c => c + 1);
      }
    };

    const socket = meetingSocket;
    const handleConnect = () => { setSocketConnected(true); fetchParticipantsFromApi(); };
    const handleDisconnect = () => setSocketConnected(false);
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('meeting:joined', handleMeetingJoined);
    socket.on('meeting:participant-joined', handleParticipantJoined);
    socket.on('meeting:participant-waiting', handleParticipantWaiting);
    socket.on('meeting:admitted', handleAdmittedToRoom);
    socket.on('meeting:participant-left', handleParticipantLeft);
    socket.on('meeting:participant-audio-changed', handleParticipantAudioChanged);
    socket.on('meeting:participant-video-changed', handleParticipantVideoChanged);
    socket.on('meeting:screen-share:started', handleScreenShareStarted);
    socket.on('meeting:screen-share:stopped', handleScreenShareStopped);
    socket.on('meeting:host-changed', handleHostChanged);
    socket.on('meeting:cohost-changed', handleCohostChanged);
    socket.on('meeting:settings:updated', handleSettingsUpdated);
    socket.on('meeting:locked', handleMeetingLocked);
    socket.on('meeting:moderated', handleModerated);
    socket.on('meeting:error', handleMeetingError);
    socket.on('meeting:ended', handleMeetingEnded);
    socket.on('meeting:participant-moderated', handleParticipantModerated);
    socket.on('meeting:participant-hand', handleParticipantHand);
    socket.on('meeting:reaction', handleReactionReceived);
    socket.on('meeting:chat:message', handleChatMessage);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('meeting:joined', handleMeetingJoined);
      socket.off('meeting:participant-joined', handleParticipantJoined);
      socket.off('meeting:participant-waiting', handleParticipantWaiting);
      socket.off('meeting:admitted', handleAdmittedToRoom);
      socket.off('meeting:participant-left', handleParticipantLeft);
      socket.off('meeting:participant-audio-changed', handleParticipantAudioChanged);
      socket.off('meeting:participant-video-changed', handleParticipantVideoChanged);
      socket.off('meeting:screen-share:started', handleScreenShareStarted);
      socket.off('meeting:screen-share:stopped', handleScreenShareStopped);
      socket.off('meeting:host-changed', handleHostChanged);
      socket.off('meeting:cohost-changed', handleCohostChanged);
      socket.off('meeting:settings:updated', handleSettingsUpdated);
      socket.off('meeting:locked', handleMeetingLocked);
      socket.off('meeting:moderated', handleModerated);
      socket.off('meeting:error', handleMeetingError);
      socket.off('meeting:ended', handleMeetingEnded);
      socket.off('meeting:participant-moderated', handleParticipantModerated);
      socket.off('meeting:participant-hand', handleParticipantHand);
      socket.off('meeting:reaction', handleReactionReceived);
      socket.off('meeting:chat:message', handleChatMessage);
    };
  }, [joinRoom, toast, navigate, meetingSocket]);

  const ensureMediaJoined = useCallback(async (): Promise<boolean> => {
    if (isProducerTransportReady()) return true;
    try {
      // Awaits the in-flight join if one is already running (no false success).
      await joinRoom();
    } catch (err) {
      console.error('Media (re)join failed:', err);
      toast({
        title: 'Media not connected',
        description: (err as Error)?.message || 'Could not connect audio/video. Please try again in a moment.',
        variant: 'destructive',
      });
      return false;
    }
    if (isProducerTransportReady()) return true;
    await new Promise(r => setTimeout(r, 300));
    return isProducerTransportReady();
  }, [isProducerTransportReady, joinRoom, toast]);

  const ensureLocalStream = useCallback(async (kind: 'audio' | 'video'): Promise<MediaStream | null> => {
    const constraints: MediaStreamConstraints = kind === 'audio' ? { audio: true } : { video: true };
    const fresh = await navigator.mediaDevices.getUserMedia(constraints);
    const combined = localStreamRef.current ? new MediaStream(localStreamRef.current.getTracks()) : new MediaStream();
    for (const track of fresh.getTracks()) {
      combined.getTracks().filter(t => t.kind === track.kind).forEach(t => t.stop());
      combined.addTrack(track);
    }
    setLocalStreamEverywhere(combined);
    return combined;
  }, [setLocalStreamEverywhere]);

  const toggleAudio = useCallback(async () => {
    if (!localParticipant) return;
    const newState = !localParticipant.microphoneState;
    setLocalParticipant(prev => prev ? { ...prev, microphoneState: newState } : null);
    setParticipants(prev => {
      const next = new Map(prev);
      const p = next.get(localParticipant.participantId);
      if (p) next.set(localParticipant.participantId, { ...p, microphoneState: newState });
      return next;
    });
    try {
      if (newState) {
        if (!producers.has('audio')) {
          const stream = await ensureLocalStream('audio');
          if (stream && (await ensureMediaJoined())) await produce(stream, 'audio');
        } else {
          localStreamRef.current?.getAudioTracks().forEach(t => { t.enabled = true; });
          await toggleProducer('audio', true);
        }
      } else {
        localStreamRef.current?.getAudioTracks().forEach(t => { t.enabled = false; });
        await toggleProducer('audio', false);
      }
    } catch (err) {
      console.error('Toggle audio failed:', err);
      toast({ title: 'Microphone unavailable', description: 'Could not access your microphone.', variant: 'destructive' });
    }
    meetingSocket.emit('meeting:toggle-audio', { enabled: newState });
  }, [localParticipant, toggleProducer, producers, ensureLocalStream, produce, meetingSocket, toast, ensureMediaJoined]);

  const toggleVideo = useCallback(async () => {
    if (!localParticipant) return;
    const newState = !localParticipant.cameraState;
    setLocalParticipant(prev => prev ? { ...prev, cameraState: newState } : null);
    setParticipants(prev => {
      const next = new Map(prev);
      const p = next.get(localParticipant.participantId);
      if (p) next.set(localParticipant.participantId, { ...p, cameraState: newState });
      return next;
    });
    try {
      if (newState) {
        if (!producers.has('video')) {
          const stream = await ensureLocalStream('video');
          if (stream && (await ensureMediaJoined())) await produce(stream, 'video');
        } else {
          localStreamRef.current?.getVideoTracks().forEach(t => { t.enabled = true; });
          await toggleProducer('video', true);
        }
      } else {
        localStreamRef.current?.getVideoTracks().forEach(t => { t.enabled = false; });
        await toggleProducer('video', false);
      }
    } catch (err) {
      console.error('Toggle video failed:', err);
      toast({ title: 'Camera unavailable', description: 'Could not access your camera.', variant: 'destructive' });
    }
    meetingSocket.emit('meeting:toggle-video', { enabled: newState });
  }, [localParticipant, toggleProducer, producers, ensureLocalStream, produce, meetingSocket, toast, ensureMediaJoined]);

  const handleScreenShare = useCallback(async () => {
    const stopSharing = async (stream?: MediaStream) => {
      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = null;
      }
      (stream || localParticipant?.screenStream)?.getTracks().forEach(t => t.stop());
      setScreenSharing(false);
      setLocalParticipant(prev => prev ? { ...prev, screenShareState: false, screenStream: undefined } : null);
      await closeProducer('screen');
      await closeProducer('screenAudio');
      meetingSocket.emit('meeting:screen-share:stop');
    };

    if (screenSharing) {
      await stopSharing();
    } else {
      try {
        let screenStream: MediaStream;
        try {
          screenStream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: true,
          });
        } catch {
          // Some browsers/sources reject audio capture for the whole
          // request; screen video must still work without system audio.
          screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        }
        if (!screenStream.getVideoTracks().length) {
          throw new Error('No screen video track was provided');
        }
        setScreenSharing(true);
        setLocalParticipant(prev => prev ? { ...prev, screenShareState: true, screenStream } : null);

        let stopHandled = false;
        const onNativeStop = () => {
          if (stopHandled) return;
          stopHandled = true;
          stopSharing(screenStream);
        };
        screenStream.getVideoTracks().forEach(t => { t.onended = onNativeStop; });
        screenStream.getAudioTracks().forEach(t => { t.onended = onNativeStop; });

        if (!(await ensureMediaJoined())) {
          stopHandled = true;
          screenStream.getTracks().forEach(t => t.stop());
          setScreenSharing(false);
          setLocalParticipant(prev => prev ? { ...prev, screenShareState: false, screenStream: undefined } : null);
          return;
        }
        await produce(screenStream, 'screen');
        if (screenStream.getAudioTracks().length) {
          await produce(screenStream, 'screenAudio').catch(e => console.warn('Screen audio produce failed (continuing video-only):', e));
        }
        meetingSocket.emit('meeting:screen-share:start');
      } catch (err) {
        console.error('Screen share error:', err);
        setScreenSharing(false);
        toast({ title: 'Screen share failed', description: 'Screen sharing was cancelled or blocked by the browser.', variant: 'destructive' });
      }
    }
  }, [screenSharing, produce, closeProducer, meetingSocket, localParticipant, toast, ensureMediaJoined]);

  const finishAndNavigate = useCallback(async () => {
    try { await leaveRoom(); } catch { /* noop */ }
    localStreamRef.current?.getTracks().forEach(t => t.stop());
    localParticipant?.screenStream?.getTracks().forEach(t => t.stop());
    disconnectAllMeetingSockets();
    navigate(localStorage.getItem('token') ? '/meetings' : '/');
  }, [leaveRoom, navigate, localParticipant]);

  const handleLeaveMeeting = useCallback(async () => {
    try {
      await API.post(`/meetings/${meeting._id}/leave`, {
        participantToken,
        participantId: participant._id,
        name: participant.displayName,
      });
    } catch {
      meetingSocket.emit('meeting:leave');
    }
    await finishAndNavigate();
  }, [meeting._id, participantToken, participant, meetingSocket, finishAndNavigate]);

  const handleEndMeeting = useCallback(async () => {
    // Confirmation is handled by the end-meeting dialog in the toolbar.
    try {
      await API.post(`/meetings/${meeting._id}/end`, {});
    } catch (err: any) {
      toast({ title: 'Could not end meeting', description: err.response?.data?.message || 'Failed to end meeting', variant: 'destructive' });
      return;
    }
    await finishAndNavigate();
  }, [meeting._id, finishAndNavigate, toast]);

  const copyMeetingLink = useCallback(async () => {
    const url = meeting.joinUrl || `${window.location.origin}/meeting/join/${meeting.meetingId}`;
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: 'Copied', description: 'Meeting link copied to clipboard' });
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
      toast({
        title: ok ? 'Copied' : 'Copy failed',
        description: ok ? 'Meeting link copied to clipboard' : 'Unable to copy the meeting link automatically',
        variant: ok ? undefined : 'destructive',
      });
    }
  }, [meeting.joinUrl, meeting.meetingId, toast]);

  const handleModerate = useCallback((participantId: string, action: string) => {
    meetingSocket.emit('meeting:moderate', { targetParticipantId: participantId, action });
  }, [meetingSocket]);

  const handleTransferHost = useCallback((participantId: string) => {
    meetingSocket.emit('meeting:transfer-host', { targetParticipantId: participantId });
  }, [meetingSocket]);

  const handleManageCohost = useCallback((participantId: string, action: 'promote' | 'demote') => {
    meetingSocket.emit('meeting:cohost', { targetParticipantId: participantId, action });
  }, [meetingSocket]);

  const handleSettingsChange = useCallback((settings: any) => {
    meetingSocket.emit('meeting:settings:update', settings);
  }, [meetingSocket]);

  const handleAdmitParticipant = useCallback(async (participantId: string) => {
    try {
      await API.post(`/meetings/${meeting._id}/admit`, { participantId });
      setWaitingParticipants(prev => prev.filter(w => w.participantId !== participantId));
    } catch (err: any) {
      toast({ title: 'Could not admit participant', description: err.response?.data?.message || 'Failed to admit participant', variant: 'destructive' });
    }
  }, [meeting._id, toast]);

  const handleRejectParticipant = useCallback(async (participantId: string) => {
    try {
      await API.post(`/meetings/${meeting._id}/reject`, { participantId });
      setWaitingParticipants(prev => prev.filter(w => w.participantId !== participantId));
    } catch (err: any) {
      toast({ title: 'Could not reject participant', description: err.response?.data?.message || 'Failed to reject participant', variant: 'destructive' });
    }
  }, [meeting._id, toast]);

  const handleAdmitAll = useCallback(async () => {
    try {
      const res = await API.post(`/meetings/${meeting._id}/admit-all`, {});
      toast({ title: 'Participants admitted', description: `${res.data.admitted || 0} participant(s) admitted` });
      setWaitingParticipants([]);
      fetchParticipantsFromApi();
    } catch (err: any) {
      toast({ title: 'Could not admit all', description: err.response?.data?.message || 'Failed to admit participants', variant: 'destructive' });
    }
  }, [meeting._id, toast, fetchParticipantsFromApi]);

  const handleMuteAll = useCallback(() => {
    meetingSocket.emit('meeting:mute-all');
    toast({ title: 'All participants muted' });
  }, [meetingSocket, toast]);

  const toggleRaiseHand = useCallback(() => {
    const next = !raisedHand;
    setRaisedHand(next);
    setLocalParticipant(prev => (prev ? { ...prev, raisedHand: next } : prev));
    setParticipants(prev => {
      const nextMap = new Map(prev);
      const p = nextMap.get(participant._id);
      if (p) nextMap.set(participant._id, { ...p, raisedHand: next });
      return nextMap;
    });
    meetingSocket.emit('meeting:raise-hand', { raised: next });
  }, [raisedHand, meetingSocket, participant._id]);

  const sendReaction = useCallback((emoji: string) => {
    meetingSocket.emit('meeting:reaction', { emoji });
    const id = Date.now() + Math.random();
    setFloatingReactions(prev => [...prev.slice(-5), { id, emoji, name: 'You' }]);
    setTimeout(() => setFloatingReactions(prev => prev.filter(r => r.id !== id)), 3500);
    setShowReactionBar(false);
  }, [meetingSocket]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch (err) {
      console.error('Fullscreen failed:', err);
    }
  }, []);

  const handleDeviceRestart = useCallback(async (kind: 'audioinput' | 'videoinput', deviceId: string) => {
    try {
      const constraints: MediaStreamConstraints = kind === 'audioinput'
        ? { audio: { deviceId: { exact: deviceId } } }
        : { video: { deviceId: { exact: deviceId } } };
      const fresh = await navigator.mediaDevices.getUserMedia(constraints);
      const combined = localStreamRef.current ? new MediaStream(localStreamRef.current.getTracks()) : new MediaStream();
      for (const track of fresh.getTracks()) {
        combined.getTracks().filter(t => t.kind === track.kind).forEach(t => t.stop());
        combined.addTrack(track);
      }
      setLocalStreamEverywhere(combined);
      await produce(combined, kind === 'audioinput' ? 'audio' : 'video');
    } catch (err) {
      console.error('Device restart failed:', err);
      toast({ title: 'Device switch failed', description: 'Could not switch to the selected device.', variant: 'destructive' });
    }
  }, [produce, setLocalStreamEverywhere, toast]);

  // Get sorted participants for display. Entries marked disconnected are
  // retained in the Map (reconnect churn) but excluded from tiles/counts so
  // departed participants don't linger as ghost tiles.
  const sortedParticipants = useMemo(() => {
    const visible = Array.from(participants.values()).filter(
      p => p.isLocal || p.connectionState !== 'disconnected'
    );
    const host = visible.find(p => p.participantType === 'host');
    const cohosts = visible.filter(p => p.participantType === 'cohost');
    const others = visible.filter(p => p.participantType === 'participant' || p.participantType === 'guest');
    return [
      ...(host ? [host] : []),
      ...cohosts,
      ...others,
    ];
  }, [participants]);

  const formatDuration = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const speakerParticipant =
    (pinnedId ? participants.get(pinnedId) : undefined) ||
    (activeSpeakerId ? participants.get(activeSpeakerId) : undefined) ||
    sortedParticipants[0] ||
    localParticipant;

  // Auto-focus a remote participant who starts sharing (once per share).
  const prevSharerRef = useRef<string | null>(null);
  useEffect(() => {
    const sharer = sortedParticipants.find(p => p.screenShareState && !p.isLocal);
    if (sharer && prevSharerRef.current !== sharer.participantId) {
      prevSharerRef.current = sharer.participantId;
      setPinnedId(sharer.participantId);
      setViewMode('speaker');
    } else if (!sharer) {
      prevSharerRef.current = null;
    }
  }, [sortedParticipants]);

  const getConnectionIcon = () => {
    if (!socketConnected || connectionState === 'failed' || connectionState === 'disconnected') {
      return <SignalZero className="h-4 w-4 text-red-500" />;
    }
    if (connectionState === 'connecting' || connectionState === 'new') {
      return <SignalLow className="h-4 w-4 text-yellow-500" />;
    }
    return <SignalHigh className="h-4 w-4 text-green-500" />;
  };

  return (
    <div className="h-[100dvh] w-full bg-meet-bg text-white flex flex-col overflow-hidden">
      <Toaster />

      {/* Top Bar */}
      <div className="min-h-14 bg-meet-bg border-b border-meet-divider flex items-center justify-between gap-3 px-3 sm:px-4 py-2 z-20">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <Video className="h-5 w-5 shrink-0 text-meet-blue" aria-hidden />
            <span className="font-medium truncate" title={meeting.title}>{meeting.title}</span>
          </div>
          <button
            type="button"
            onClick={copyMeetingLink}
            title="Copy meeting link"
            aria-label="Copy meeting link"
            className="hidden sm:inline-flex shrink-0 px-2 py-1 bg-meet-elevated hover:bg-meet-tile rounded-md text-xs text-meet-subtext font-mono transition-colors"
          >
            {meeting.meetingId}
          </button>
        </div>

        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          <div className="flex items-center gap-2 px-3 py-1 bg-meet-elevated rounded-full" role="status" aria-label={socketConnected ? 'Connected' : 'Connection lost'}>
            {getConnectionIcon()}
            <span className="hidden md:inline text-xs text-meet-subtext">
              {socketConnected ? 'Connected' : 'Reconnecting…'}
            </span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1 bg-meet-elevated rounded-full">
            <span className="text-sm font-mono text-white" aria-label={`Meeting duration ${formatDuration(meetingDuration)}`}>{formatDuration(meetingDuration)}</span>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="text-white hover:bg-meet-elevated rounded-full min-h-11 min-w-11" aria-label="More options">
                <MoreHorizontal className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-meet-surface border-meet-divider min-w-[220px]">
              <DropdownMenuLabel className="text-meet-subtext">Meeting options</DropdownMenuLabel>
              <DropdownMenuItem className='text-white focus:bg-meet-elevated' onClick={copyMeetingLink}>
                <Copy className="h-4 w-4 mr-2" />
                Copy meeting link
              </DropdownMenuItem>
              <DropdownMenuItem className='text-white focus:bg-meet-elevated' onClick={copyMeetingLink}>
                <Share2 className="h-4 w-4 mr-2" />
                Invite others
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-meet-divider" />
              <DropdownMenuItem className='text-white focus:bg-meet-elevated' onClick={() => { setSettingsOpen(true); setParticipantsOpen(false); setChatOpen(false); }}>
                <Settings className="h-4 w-4 mr-2" />
                Settings
              </DropdownMenuItem>
              <DropdownMenuItem className='text-white focus:bg-meet-elevated' onClick={toggleFullscreen}>
                {isFullscreen ? <Minimize2 className="h-4 w-4 mr-2" /> : <Maximize2 className="h-4 w-4 mr-2" />}
                {isFullscreen ? 'Exit full screen' : 'Full screen'}
              </DropdownMenuItem>
              <DropdownMenuItem className='text-white focus:bg-meet-elevated' onClick={() => setShowDiagnostics(true)}>
                <Activity className="h-4 w-4 mr-2" />
                Report a technical issue
              </DropdownMenuItem>
              {localParticipant?.participantType === 'host' && (
                <DropdownMenuItem onClick={() => setShowEndConfirm(true)} className="text-meet-red focus:bg-meet-elevated">
                  <Phone className="h-4 w-4 mr-2" />
                  End meeting for everyone
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Main Video Area */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Video Grid */}
        <div className={`flex-1 min-w-0 min-h-0 ${viewMode === 'speaker' ? 'flex items-center justify-center p-3 sm:p-4' : 'flex flex-col'}`}>
          {viewMode === 'speaker' ? (
            // Speaker view
            <>
              {speakerParticipant && (
                <ParticipantVideo
                  participant={speakerParticipant}
                  isLarge={true}
                  isPinned={pinnedId === speakerParticipant.participantId}
                  onTileClick={(pid) => setPinnedId(prev => (prev === pid ? null : pid))}
                  isScreenShare={speakerParticipant.screenShareState && (speakerParticipant.isLocal || screenStreams.has(speakerParticipant.participantId))}
                  screenStream={screenStreams.get(speakerParticipant.participantId) || speakerParticipant.screenStream}
                />
              )}
              {/* Thumbnail strip at bottom */}
              <div className="absolute bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-10 max-w-[calc(100%-1rem)] overflow-x-auto px-1 py-1">
                {sortedParticipants.slice(0, 6).map(p => (
                  <ParticipantVideo
                    key={p.participantId}
                    participant={p}
                    isLarge={false}
                    isThumbnail
                    onTileClick={(pid) => setPinnedId(prev => (prev === pid ? null : pid))}
                  />
                ))}
              </div>
            </>
          ) : (
            // Grid view — margin-auto safely centers small grids in the stage
            // and collapses to 0 (with internal scroll) when tiles overflow.
            <div className={`grid gap-2 sm:gap-3 p-3 sm:p-4 overflow-y-auto w-full max-h-full m-auto ${getGridCols(sortedParticipants.length)}`}>
              {sortedParticipants.map(p => (
                <ParticipantVideo
                  key={p.participantId}
                  participant={p}
                  isLarge={false}
                  isPinned={pinnedId === p.participantId}
                  onTileClick={(pid) => { setPinnedId(prev => (prev === pid ? null : pid)); setViewMode('speaker'); }}
                  isScreenShare={p.screenShareState && (p.isLocal || screenStreams.has(p.participantId))}
                  screenStream={screenStreams.get(p.participantId) || p.screenStream}
                />
              ))}
            </div>
          )}

          {/* Screen Share Overlay (local sharer preview) */}
          {screenSharing && localParticipant?.screenStream && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-black">
              <video
                ref={(el) => {
                  screenVideoRef.current = el;
                  if (el) el.srcObject = localParticipant.screenStream || null;
                }}
                autoPlay
                playsInline
                muted
                className="max-w-full max-h-full object-contain"
              />
              <div className="absolute top-3 left-3 z-20 inline-flex items-center gap-2 rounded-full bg-meet-elevated/90 px-3 py-1.5 text-sm text-white">
                <Monitor className="h-4 w-4 text-meet-green" aria-hidden />
                You are presenting
              </div>
              <Button
                variant="destructive"
                className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 rounded-full min-h-11 px-5"
                onClick={handleScreenShare}
              >
                <MonitorX className="h-5 w-5 mr-2" />
                Stop sharing
              </Button>
            </div>
          )}
        </div>

        {/* Side Panels — overlay sheet below md, docked + collapsible on md+.
            Panels stay mounted (hidden) so chat drafts/scroll survive tab switches. */}
        <div
          className={`absolute md:relative inset-y-0 right-0 z-30 border-l border-meet-divider flex-col bg-meet-surface shadow-2xl md:shadow-none w-[min(88vw,360px)] lg:w-[380px] ${participantsOpen || chatOpen || settingsOpen ? 'flex' : 'hidden'}`}
          role="complementary"
          aria-label="Meeting panel"
        >
          {/* Panel Tabs */}
          <div className="flex border-b border-meet-divider bg-meet-bg/60" role="tablist" aria-label="Meeting panels">
            <Button
              variant={participantsOpen ? 'default' : 'ghost'}
              className="flex-1 min-h-11 py-2 px-2 text-sm h-auto rounded-none"
              role="tab"
              aria-selected={participantsOpen}
              onClick={() => { setParticipantsOpen(v => !v); setChatOpen(false); setSettingsOpen(false); }}
            >
              <Users className="h-4 w-4 mr-1 shrink-0" />
              <span className="truncate">People ({sortedParticipants.length})</span>
            </Button>
            <Button
              variant={chatOpen ? 'default' : 'ghost'}
              className="flex-1 min-h-11 py-2 px-2 text-sm h-auto rounded-none"
              role="tab"
              aria-selected={chatOpen}
              onClick={() => { setChatOpen(v => !v); setParticipantsOpen(false); setSettingsOpen(false); }}
            >
              <MessageSquare className="h-4 w-4 mr-1 shrink-0" />
              Chat
            </Button>
            <Button
              variant={settingsOpen ? 'default' : 'ghost'}
              className="flex-1 min-h-11 py-2 px-2 text-sm h-auto rounded-none"
              role="tab"
              aria-selected={settingsOpen}
              onClick={() => { setSettingsOpen(v => !v); setChatOpen(false); setParticipantsOpen(false); }}
            >
              <Settings className="h-4 w-4 mr-1 shrink-0" />
              Settings
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 min-h-11 min-w-11 rounded-none text-meet-subtext hover:text-white"
              onClick={() => { setParticipantsOpen(false); setChatOpen(false); setSettingsOpen(false); }}
              aria-label="Close panel"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Panel Content — kept mounted, toggled with hidden */}
          <div className="flex-1 min-h-0 overflow-hidden">
            <div className={participantsOpen ? 'h-full' : 'hidden h-full'}>
              <ParticipantsPanel
                participants={sortedParticipants}
                waitingParticipants={waitingParticipants}
                localParticipantId={localParticipant?.participantId}
                localParticipantType={localParticipant?.participantType}
                onModerate={handleModerate}
                onTransferHost={handleTransferHost}
                onManageCohost={handleManageCohost}
                onAdmit={handleAdmitParticipant}
                onReject={handleRejectParticipant}
                onAdmitAll={handleAdmitAll}
                onMuteAll={handleMuteAll}
                joinUrl={meeting.joinUrl || `${window.location.origin}/meeting/join/${meeting.meetingId}`}
              />
            </div>
            <div className={chatOpen ? 'h-full' : 'hidden h-full'}>
              <ChatPanel
                meetingId={meeting._id}
                participantToken={participantToken}
                participantId={localParticipant?.participantId}
                participantName={localParticipant?.displayName}
                participantType={localParticipant?.participantType}
                socket={meetingSocket}
                allowChat={meetingState.settings?.allowChat !== false}
              />
            </div>
            <div className={settingsOpen ? 'h-full overflow-y-auto' : 'hidden h-full'}>
              <SettingsPanel
                meeting={meetingState}
                localParticipant={localParticipant}
                isHost={localParticipant?.participantType === 'host'}
                onSettingsChange={handleSettingsChange}
                onDevicesChange={handleDeviceRestart}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Reconnecting banner */}
      {!socketConnected && (
        <div className="bg-amber-500 text-amber-950 text-center text-sm font-medium py-1.5 px-4 z-20">
          Connection lost — reconnecting…
        </div>
      )}

      {/* Bottom Control Bar — Meet-style: single row, 48px circles, safe-area aware */}
      <div className="relative bg-meet-bg border-t border-meet-divider z-20 px-2 sm:px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
        <div className="flex items-center justify-start min-[400px]:justify-center sm:justify-start gap-1.5 sm:gap-2 overflow-x-auto min-w-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden py-0.5">
          <Button
            variant={localParticipant?.microphoneState ? 'ghost' : 'destructive'}
            size="icon"
            className={`h-11 w-11 sm:h-12 sm:w-12 shrink-0 rounded-full ${localParticipant?.microphoneState ? 'bg-meet-elevated text-white hover:bg-meet-tile' : ''}`}
            onClick={toggleAudio}
            aria-label={localParticipant?.microphoneState ? 'Mute microphone' : 'Unmute microphone'}
            aria-pressed={!!localParticipant?.microphoneState}
            title={localParticipant?.microphoneState ? 'Mute' : 'Unmute'}
          >
            {localParticipant?.microphoneState ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
          </Button>
          <Button
            variant={localParticipant?.cameraState ? 'ghost' : 'destructive'}
            size="icon"
            className={`h-11 w-11 sm:h-12 sm:w-12 shrink-0 rounded-full ${localParticipant?.cameraState ? 'bg-meet-elevated text-white hover:bg-meet-tile' : ''}`}
            onClick={toggleVideo}
            aria-label={localParticipant?.cameraState ? 'Turn camera off' : 'Turn camera on'}
            aria-pressed={!!localParticipant?.cameraState}
            title={localParticipant?.cameraState ? 'Turn off camera' : 'Turn on camera'}
          >
            {localParticipant?.cameraState ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
          </Button>
          <Button
            variant={screenSharing ? 'destructive' : 'ghost'}
            size="icon"
            className={`h-11 w-11 sm:h-12 sm:w-12 shrink-0 rounded-full ${screenSharing ? '' : 'bg-meet-elevated text-white hover:bg-meet-tile'}`}
            onClick={handleScreenShare}
            aria-label={screenSharing ? 'Stop sharing screen' : 'Share screen'}
            aria-pressed={screenSharing}
            title={screenSharing ? 'Stop sharing' : 'Share screen'}
          >
            {screenSharing ? <MonitorX className="h-5 w-5" /> : <Monitor className="h-5 w-5" />}
          </Button>
          <Button
            variant={raisedHand ? 'ghost' : 'ghost'}
            size="icon"
            className={`h-11 w-11 sm:h-12 sm:w-12 shrink-0 rounded-full ${raisedHand ? 'bg-meet-yellow text-meet-ink hover:bg-meet-yellow' : 'bg-meet-elevated text-white hover:bg-meet-tile'}`}
            onClick={toggleRaiseHand}
            aria-label={raisedHand ? 'Lower hand' : 'Raise hand'}
            aria-pressed={raisedHand}
            title={raisedHand ? 'Lower hand' : 'Raise hand'}
          >
            <Hand className="h-5 w-5" />
          </Button>
          <div className="relative shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className={`h-11 w-11 sm:h-12 sm:w-12 rounded-full ${showReactionBar ? 'bg-meet-blue text-white hover:bg-meet-blue-hover' : 'bg-meet-elevated text-white hover:bg-meet-tile'}`}
              onClick={() => setShowReactionBar(v => !v)}
              aria-label="Reactions"
              aria-expanded={showReactionBar}
              title="Reactions"
            >
              <Smile className="h-5 w-5" />
            </Button>
            {showReactionBar && (
              <div className="absolute bottom-full left-0 mb-2 flex gap-1 bg-meet-surface border border-meet-divider rounded-full px-2 py-1.5 shadow-xl z-40" role="menu" aria-label="Send a reaction">
                {([['👍', 'Thumbs up'], ['❤️', 'Heart'], ['😂', 'Laugh'], ['😮', 'Surprised'], ['👏', 'Clap'], ['🎉', 'Celebrate']] as Array<[string, string]>).map(([emoji, label]) => (
                  <button
                    key={emoji}
                    type="button"
                    className="min-h-11 min-w-11 text-xl rounded-full hover:scale-110 hover:bg-meet-elevated transition flex items-center justify-center"
                    onClick={() => sendReaction(emoji)}
                    aria-label={`React with ${label}`}
                    title={label}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>
          <Separator className="h-6 w-px mx-1 sm:mx-2 hidden sm:block bg-meet-divider shrink-0" orientation="vertical" />
          <Button
            variant="ghost"
            size="icon"
            className={`h-11 w-11 sm:h-12 sm:w-12 shrink-0 rounded-full ${participantsOpen ? 'bg-meet-blue text-white hover:bg-meet-blue-hover' : 'bg-meet-elevated text-white hover:bg-meet-tile'}`}
            onClick={() => { setParticipantsOpen(v => !v); setChatOpen(false); setSettingsOpen(false); }}
            aria-label={`Participants (${sortedParticipants.length})`}
            aria-pressed={participantsOpen}
            title="Participants"
          >
            <Users className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={`h-11 w-11 sm:h-12 sm:w-12 shrink-0 rounded-full relative ${chatOpen ? 'bg-meet-blue text-white hover:bg-meet-blue-hover' : 'bg-meet-elevated text-white hover:bg-meet-tile'}`}
            onClick={() => { setChatOpen(v => !v); setParticipantsOpen(false); setSettingsOpen(false); }}
            aria-label={`Chat${unreadChat > 0 ? `, ${unreadChat} unread` : ''}`}
            aria-pressed={chatOpen}
            title="Chat"
          >
            <MessageSquare className="h-5 w-5" />
            {!chatOpen && unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-meet-red text-white text-[11px] font-bold flex items-center justify-center">
                {unreadChat > 99 ? '99+' : unreadChat}
              </span>
            )}
          </Button>
        </div>

        <div className="flex items-center justify-end sm:justify-start gap-1.5 sm:gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5 sm:gap-2">
          <Button
            variant="ghost"
            size="icon"
            className={`h-11 w-11 sm:h-12 sm:w-12 rounded-full ${viewMode === 'speaker' ? 'bg-meet-blue text-white hover:bg-meet-blue-hover' : 'bg-meet-elevated text-white hover:bg-meet-tile'}`}
            onClick={() => setViewMode('speaker')}
            aria-label="Speaker view"
            aria-pressed={viewMode === 'speaker'}
            title="Speaker view"
          >
            <LayoutDashboard className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={`h-11 w-11 sm:h-12 sm:w-12 rounded-full ${viewMode === 'grid' ? 'bg-meet-blue text-white hover:bg-meet-blue-hover' : 'bg-meet-elevated text-white hover:bg-meet-tile'}`}
            onClick={() => setViewMode('grid')}
            aria-label="Grid view"
            aria-pressed={viewMode === 'grid'}
            title="Grid view"
          >
            <LayoutGrid className="h-5 w-5" />
          </Button>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11 sm:h-12 sm:w-12 rounded-full bg-meet-elevated text-white hover:bg-meet-tile shrink-0"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
          </Button>
          <Button
            variant="destructive"
            size="lg"
            className="min-h-11 sm:h-12 px-3 sm:px-6 rounded-full bg-meet-red hover:bg-meet-red shrink-0"
            onClick={() => (localParticipant?.participantType === 'host' ? setShowEndConfirm(true) : setShowLeaveConfirm(true))}
            aria-label={localParticipant?.participantType === 'host' ? 'End meeting for everyone' : 'Leave meeting'}
            title={localParticipant?.participantType === 'host' ? 'End meeting for everyone' : 'Leave meeting'}
          >
            <Phone className="h-5 w-5 sm:mr-2" />
            <span className="hidden sm:inline">{localParticipant?.participantType === 'host' ? 'End meeting' : 'Leave meeting'}</span>
          </Button>
        </div>
        </div>
      </div>

      {/* Floating reactions */}
      <div className="pointer-events-none absolute bottom-24 right-4 z-40 flex flex-col items-end gap-1">
        {floatingReactions.map(r => (
          <div key={r.id} className="animate-bounce text-3xl drop-shadow-lg" title={r.name}>
            {r.emoji}
          </div>
        ))}
      </div>

      {/* Meeting ended screen */}
      {meetingEnded && (
        <div className="absolute inset-0 z-50 bg-slate-950/95 flex items-center justify-center p-4">
          <div className="text-center max-w-md">
            <div className="h-20 w-20 mx-auto mb-5 bg-slate-800 rounded-full flex items-center justify-center">
              <Phone className="h-9 w-9 text-slate-300" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">This meeting has ended</h2>
            <p className="text-slate-400 mb-1">{meeting.title}</p>
            <p className="text-slate-500 text-sm mb-6">
              Duration {formatDuration(meetingDuration)} • {sortedParticipants.length} participant(s) were in the meeting
            </p>
            <Button
              size="lg"
              className="rounded-full min-h-11 px-6 bg-meet-blue hover:bg-meet-blue-hover"
              onClick={() => void finishAndNavigate()}
            >
              Return to dashboard
            </Button>
          </div>
        </div>
      )}

      {/* Leave confirmation */}
      <Dialog open={showLeaveConfirm} onOpenChange={setShowLeaveConfirm}>
        <DialogContent className="max-w-md bg-meet-surface border-meet-divider text-white">
          <DialogHeader>
            <DialogTitle>Leave meeting?</DialogTitle>
            <DialogDescription className="text-meet-subtext">
              You can rejoin this meeting while it is still running.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2">
            <Button variant="ghost" className="min-h-11 rounded-full text-white hover:bg-meet-elevated" onClick={() => setShowLeaveConfirm(false)}>
              Stay
            </Button>
            <Button
              variant="destructive"
              className="min-h-11 rounded-full bg-meet-red hover:bg-meet-red"
              onClick={() => { setShowLeaveConfirm(false); void handleLeaveMeeting(); }}
            >
              <Phone className="h-4 w-4 mr-2" />
              Leave meeting
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* End-for-everyone confirmation (host only) */}
      <Dialog open={showEndConfirm} onOpenChange={setShowEndConfirm}>
        <DialogContent className="max-w-md bg-meet-surface border-meet-divider text-white">
          <DialogHeader>
            <DialogTitle>End meeting for everyone?</DialogTitle>
            <DialogDescription className="text-meet-subtext">
              This ends the meeting for all participants. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2">
            <Button variant="ghost" className="min-h-11 rounded-full text-white hover:bg-meet-elevated" onClick={() => setShowEndConfirm(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="min-h-11 rounded-full bg-meet-red hover:bg-meet-red"
              onClick={() => { setShowEndConfirm(false); void handleEndMeeting(); }}
            >
              <Phone className="h-4 w-4 mr-2" />
              End meeting
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diagnostics dialog */}
      <Dialog open={showDiagnostics} onOpenChange={(open) => setShowDiagnostics(open)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Report Technical Issue</DialogTitle>
            <DialogDescription>
              Copy these details and share them with your IT/admin team. Nothing is sent automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="py-3">
            <textarea
              readOnly
              rows={8}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-700"
              value={[
                `Meeting: ${meeting.title} (${meeting.meetingId})`,
                `Participant: ${localParticipant?.displayName || ''} (${participant._id})`,
                `Role: ${localParticipant?.participantType || ''}`,
                `Socket: ${socketConnected ? 'connected' : 'disconnected'}`,
                `Media: ${connectionState}`,
                `Microphone: ${localParticipant?.microphoneState ? 'on' : 'off'} | Camera: ${localParticipant?.cameraState ? 'on' : 'off'}`,
                `User agent: ${navigator.userAgent}`,
                `Time: ${new Date().toISOString()}`,
              ].join('\n')}
            />
          </div>
          <DialogFooter className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowDiagnostics(false)}>Close</Button>
            <Button
              onClick={async () => {
                const text = [
                  `Meeting: ${meeting.title} (${meeting.meetingId})`,
                  `Participant: ${localParticipant?.displayName || ''} (${participant._id})`,
                  `Role: ${localParticipant?.participantType || ''}`,
                  `Socket: ${socketConnected ? 'connected' : 'disconnected'}`,
                  `Media: ${connectionState}`,
                  `User agent: ${navigator.userAgent}`,
                  `Time: ${new Date().toISOString()}`,
                ].join('\n');
                try {
                  await navigator.clipboard.writeText(text);
                  toast({ title: 'Diagnostics copied', description: 'Share the copied details with your IT/admin team.' });
                } catch {
                  toast({ title: 'Copy failed', description: 'Select and copy the text manually.', variant: 'destructive' });
                }
              }}
            >
              Copy Diagnostics
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

// Static class map (Tailwind-safe: no dynamic class construction).
// Tiles are aspect-video; the stage scrolls when rows exceed the height.
const getGridCols = (count: number) => {
  if (count <= 1) return 'grid-cols-1 max-w-5xl mx-auto';
  if (count <= 2) return 'grid-cols-1 sm:grid-cols-2';
  if (count <= 4) return 'grid-cols-1 min-[480px]:grid-cols-2';
  if (count <= 9) return 'grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3';
  if (count <= 16) return 'grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';
  return 'grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5';
};

interface ParticipantVideoProps {
  participant: Participant;
  isLarge?: boolean;
  isThumbnail?: boolean;
  isScreenShare?: boolean;
  screenStream?: MediaStream;
  onTileClick?: (participantId: string) => void;
  isPinned?: boolean;
}

const ParticipantVideo: React.FC<ParticipantVideoProps> = ({
  participant,
  isLarge = false,
  isThumbnail = false,
  isScreenShare = false,
  screenStream,
  onTileClick,
  isPinned = false,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    // Always mirror the *current* stream — including null after a
    // participant leaves — so tiles never freeze on a stale frame.
    const nextStream = (isScreenShare && screenStream) ? screenStream : (participant.stream || null);
    setStream(prev => (prev === nextStream ? prev : nextStream));
  }, [participant.stream, screenStream, isScreenShare]);

  useEffect(() => {
    if (!participant.isLocal) {
      console.info(`[tile] ${participant.participantId} streamTracks=${stream?.getTracks().length || 0} cam=${participant.cameraState}`);
    }
    const vid = videoRef.current;
    if (!vid) return;
    vid.srcObject = stream;
    if (stream) {
      // Explicit play(): remotes may be blocked by autoplay policy until a
      // user gesture; retry once on first interaction.
      const attempt = vid.play();
      if (attempt) {
        attempt.catch(() => {
          const retry = () => {
            window.removeEventListener('pointerdown', retry);
            vid.play().catch(() => {});
          };
          window.addEventListener('pointerdown', retry);
        });
      }
    }
  }, [stream]);

  const displayName = participant.displayName || participant.guestName || 'Unknown';
  const isHost = participant.participantType === 'host';
  const isCohost = participant.participantType === 'cohost';

  if (isThumbnail) {
    return (
      <div
        className={`relative w-16 h-12 shrink-0 rounded-lg overflow-hidden border-2 ${isHost ? 'border-meet-blue' : isCohost ? 'border-meet-subtext' : 'border-meet-divider'} cursor-pointer hover:scale-105 transition-transform`}
        onClick={() => onTileClick?.(participant.participantId)}
        title={`${displayName} — click to focus`}
        role="button"
        aria-label={`Focus ${displayName}`}
      >
        {stream ? (
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-slate-800 flex items-center justify-center">
            <span className="text-xs font-medium text-slate-500">{displayName.charAt(0).toUpperCase()}</span>
          </div>
        )}
        {!participant.microphoneState && (
          <div className="absolute bottom-1 right-1 bg-red-500/90 rounded-full p-1">
            <MicOff className="h-3 w-3 text-white" />
          </div>
        )}
        {!participant.cameraState && !participant.screenShareState && (
          <div className="absolute bottom-1 left-1 bg-slate-700/90 rounded-full p-1">
            <VideoOff className="h-3 w-3 text-slate-300" />
          </div>
        )}
        {isHost && (
          <Badge className="absolute top-1 left-1 bg-blue-500 text-white text-xs">Host</Badge>
        )}
        {isCohost && (
          <Badge className="absolute top-1 left-1 bg-purple-500 text-white text-xs">Co-host</Badge>
        )}
      </div>
    );
  }

  const handleDoubleClick = async () => {
    const vid = videoRef.current;
    if (!vid) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await vid.requestPictureInPicture();
      }
    } catch (err) {
      console.error('Picture-in-picture failed:', err);
    }
  };

  const showingVideo = !!(stream && (participant.cameraState || participant.screenShareState || isScreenShare));
  const initials = (displayName || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(n => n[0]).join('').toUpperCase() || '?';

  return (
    <div
      className={`relative bg-meet-surface overflow-hidden flex flex-col cursor-pointer rounded-2xl ${isLarge ? 'flex-1 w-full h-full min-h-0' : 'aspect-video w-full'} ${participant.isLocal ? 'ring-2 ring-meet-blue' : ''} ${isPinned ? 'ring-2 ring-meet-yellow' : ''}`}
      onClick={() => onTileClick?.(participant.participantId)}
      onDoubleClick={handleDoubleClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTileClick?.(participant.participantId); } }}
      tabIndex={0}
      role="button"
      aria-label={`${displayName}${participant.screenShareState ? ', sharing screen' : ''}. Activate to pin.`}
      title="Click to pin • Double-click for picture-in-picture"
    >
      {stream && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          // Screen shares must never crop: contain on black. Cameras cover.
          className={participant.cameraState || participant.screenShareState || isScreenShare
            ? `absolute inset-0 w-full h-full ${isScreenShare || participant.screenShareState ? 'object-contain bg-black' : 'object-cover'}`
            : 'hidden'}
          muted={participant.isLocal}
        />
      )}
      {!showingVideo && (
        <div className="absolute inset-0 flex items-center justify-center bg-meet-tile/40">
          <div className="text-center px-3">
            <div className="h-16 w-16 sm:h-20 sm:w-20 mx-auto mb-2 rounded-full bg-meet-tile flex items-center justify-center" aria-hidden>
              <span className="text-2xl font-medium text-white">{initials}</span>
            </div>
            <p className="text-sm text-meet-subtext truncate max-w-[220px]">{displayName}</p>
            {!participant.screenShareState && (
              <p className="text-xs text-meet-subtext/80 mt-0.5">Camera off</p>
            )}
          </div>
        </div>
      )}

      {/* Overlay Info */}
      <div className="absolute bottom-0 left-0 right-0 p-2.5 sm:p-3 bg-gradient-to-t from-black/80 to-transparent">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span className="font-medium text-sm truncate">{displayName}</span>
            {isHost && <Badge className="bg-meet-blue text-white text-[11px] shrink-0">Host</Badge>}
            {isCohost && <Badge className="bg-meet-tile text-white text-[11px] shrink-0">Co-host</Badge>}
            {participant.participantType === 'guest' && <Badge className="bg-meet-tile text-white text-[11px] shrink-0">Guest</Badge>}
            {participant.raisedHand && (
              <span className="bg-meet-yellow text-meet-ink rounded-full p-1 shrink-0" title="Hand raised" aria-label="Hand raised">
                <Hand className="h-3 w-3" />
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {(isScreenShare || participant.screenShareState) && (
              <span className="inline-flex items-center gap-1 bg-meet-green text-white rounded-full px-2 py-1 text-[11px] font-medium" title={`${displayName} is presenting`}>
                <Monitor className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Presenting</span>
              </span>
            )}
            {!participant.microphoneState && (
              <span className="bg-meet-red rounded-full p-1.5" title="Microphone muted" aria-label="Microphone muted">
                <MicOff className="h-3.5 w-3.5 text-white" />
              </span>
            )}
            {!participant.cameraState && !participant.screenShareState && (
              <span className="bg-meet-tile rounded-full p-1.5" title="Camera off" aria-label="Camera off">
                <VideoOff className="h-3.5 w-3.5 text-meet-subtext" />
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

