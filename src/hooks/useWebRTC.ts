import {
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import type { Socket } from 'socket.io-client';
import { useLocalMedia } from './useLocalMedia';
import { useScreenShare } from './useScreenShare';
import { usePeerConnections, type IceServersInput } from './usePeerConnections';

export interface WebRTCParticipant {
  participantId: string;
  displayName: string;
  photo: string | null;
  participantType: 'host' | 'cohost' | 'participant' | 'guest';
  microphoneState: boolean;
  cameraState: boolean;
  screenShareState: boolean;
  connectionState: 'connecting' | 'connected' | 'disconnected' | 'failed' | 'reconnecting';
  stream: MediaStream | null;
  screenStream: MediaStream | null;
  isLocal: boolean;
}

export interface UseWebRTCOptions {
  socket: Socket | null;
  localParticipantId: string;
  localParticipant: WebRTCParticipant;
  iceServers: IceServersInput;
  maxVideoPublishers?: number;
  onPeerStateChange?: (participantId: string, state: any) => void;
  onError?: (participantId: string, error: string) => void;
}

export interface UseWebRTCReturn {
  // Local media
  localStream: MediaStream | null;
  screenStream: MediaStream | null;
  localMediaError: string | null;
  screenShareError: string | null;
  isAudioEnabled: boolean;
  isVideoEnabled: boolean;
  isScreenSharing: boolean;
  isLocalMediaLoading: boolean;
  supportsScreenShare: boolean;

  // Remote peers
  peers: Map<string, WebRTCParticipant>;
  peerStates: Map<string, any>;

  // Actions
  startLocalMedia: (constraints?: any) => Promise<void>;
  toggleAudio: (enabled: boolean) => void;
  toggleVideo: (enabled: boolean) => void;
  startScreenShare: () => Promise<void>;
  stopScreenShare: () => void;
  addRemoteParticipant: (participant: WebRTCParticipant) => void;
  removeRemoteParticipant: (participantId: string) => void;
  updateRemoteParticipant: (participantId: string, updates: Partial<WebRTCParticipant>) => void;
  leave: () => void;
}

export function useWebRTC(options: UseWebRTCOptions): UseWebRTCReturn {
  const {
    socket,
    localParticipantId,
    localParticipant,
    iceServers,
    maxVideoPublishers = 4,
    onPeerStateChange,
    onError,
  } = options;

  const [remoteParticipants, setRemoteParticipants] = useState<Map<string, WebRTCParticipant>>(
    new Map()
  );

  // Local media hooks
  const {
    stream: localStream,
    isLoading: isLocalMediaLoading,
    error: localMediaError,
    isAudioEnabled,
    isVideoEnabled,
    startMedia: startLocalMediaRaw,
    toggleAudio: toggleAudioRaw,
    toggleVideo: toggleVideoRaw,
    cleanup: cleanupLocalMedia,
  } = useLocalMedia();

  // Screen share hook
  const {
    stream: screenStream,
    isSharing: isScreenSharing,
    error: screenShareError,
    startScreenShare: startScreenShareRaw,
    stopScreenShare: stopScreenShareRaw,
    cleanup: cleanupScreenShare,
  } = useScreenShare({
    onStopped: () => {
      // This will trigger the effect that handles screen share cleanup and renegotiation
      console.log('[WebRTC] Screen share stopped by browser (user clicked stop sharing button)');
    },
  });

  // Peer connections hook
  const {
    peers: peerConnections,
    peerStates,
    getOrCreatePeerConnection,
    removePeerConnection,
    closeAll,
    addTrackToAll,
    removeTrackFromAll,
    updateLocalStream,
    handleOffer,
    handleAnswer,
    handleIceCandidate,
    signalNegotiation,
    enableAutoIceRestart,
  } = usePeerConnections({
    socket,
    localStream: localStream || undefined,
    iceServers,
    participantId: localParticipantId,
    onRemoteTrack: (remoteParticipantId, track, stream) => {
      const isScreenShare = track.kind === 'video' && track.label &&
        (track.label.toLowerCase().includes('screen') || track.label.toLowerCase().includes('monitor') || track.label.toLowerCase().includes('window'));

      setRemoteParticipants((prev) => {
        const next = new Map(prev);
        const existing = next.get(remoteParticipantId);
        if (existing) {
          const merged = new MediaStream(
            [...(existing.stream?.getTracks() || []), track].filter(
              (t, i, arr) => arr.findIndex((x) => x.id === t.id) === i
            )
          );
          next.set(remoteParticipantId, {
            ...existing,
            stream: merged,
            screenShareState: isScreenShare ? true : existing.screenShareState,
            screenStream: isScreenShare ? stream : existing.screenStream,
          });
        } else {
          next.set(remoteParticipantId, {
            participantId: remoteParticipantId,
            displayName: '',
            photo: null,
            participantType: 'participant',
            microphoneState: track.kind === 'audio',
            cameraState: track.kind === 'video' && !isScreenShare,
            screenShareState: isScreenShare,
            connectionState: 'connected',
            stream,
            screenStream: isScreenShare ? stream : null,
            isLocal: false,
          });
        }
        return next;
      });
    },
    onRemoteStreamRemoved: (remoteParticipantId) => {
      setRemoteParticipants((prev) => {
        const next = new Map(prev);
        const existing = next.get(remoteParticipantId);
        if (existing) {
          next.set(remoteParticipantId, { ...existing, stream: null });
        }
        return next;
      });
    },
    onConnectionStateChange: (remoteParticipantId, state) => {
      setRemoteParticipants((prev) => {
        const next = new Map(prev);
        const existing = next.get(remoteParticipantId);
        if (existing) {
          next.set(remoteParticipantId, {
            ...existing,
            connectionState: state.connectionState as any,
          });
        }
        return next;
      });
      onPeerStateChange?.(remoteParticipantId, state);
    },
    onError: (remoteParticipantId, error) => {
      onError?.(remoteParticipantId, error);
    },
  });

  // Refs
  const screenShareActiveRef = useRef(false);
  const lastLocalStream = useRef<MediaStream | null>(null);
  const peerConnectionsRef = useRef<Map<string, any>>(new Map());

  // Keep peerConnectionsRef in sync
  useEffect(() => {
    peerConnectionsRef.current = peerConnections;
  }, [peerConnections]);

  // When local stream changes, update all peer connections
  useEffect(() => {
    if (localStream && localStream !== lastLocalStream.current) {
      updateLocalStream(localStream);
      lastLocalStream.current = localStream;
    }
  }, [localStream, updateLocalStream]);

  // When screen stream changes, replace video track on all peer connections
  useEffect(() => {
    if (screenStream) {
      const videoTrack = screenStream.getVideoTracks()[0];
      if (videoTrack) {
        addTrackToAll(videoTrack, screenStream);
        screenShareActiveRef.current = true;
        // Signal renegotiation to all peers so they receive the new screen share track
        peerConnectionsRef.current.forEach((_, participantId) => {
          signalNegotiation(participantId, true);
        });
        // Update local participant's screen share state
        setRemoteParticipants((prev) => {
          const next = new Map(prev);
          const existing = next.get(localParticipantId);
          if (existing) {
            next.set(localParticipantId, { ...existing, screenShareState: true, screenStream });
          }
          return next;
        });
      }
    } else if (screenShareActiveRef.current) {
      // Screen sharing stopped, remove video track (but keep camera if enabled)
      removeTrackFromAll('video');
      screenShareActiveRef.current = false;
      // Signal renegotiation to all peers so they know screen share ended
      peerConnectionsRef.current.forEach((_, participantId) => {
        signalNegotiation(participantId, true);
      });
      // Update local participant's screen share state
      setRemoteParticipants((prev) => {
        const next = new Map(prev);
        const existing = next.get(localParticipantId);
        if (existing) {
          next.set(localParticipantId, { ...existing, screenShareState: false, screenStream: null });
        }
        return next;
      });
    }
  }, [screenStream, addTrackToAll, removeTrackFromAll, signalNegotiation, localParticipantId]);

  // Start local media (camera + mic)
  const startLocalMedia = useCallback(
    async (constraints?: any) => {
      await startLocalMediaRaw(constraints);
    },
    [startLocalMediaRaw]
  );

  // Toggle audio
  const toggleAudio = useCallback(
    (enabled: boolean) => {
      toggleAudioRaw(enabled);
      // Signal renegotiation if we have a local stream (don't force offerer - just track enable/disable)
      if (localStream) {
        const audioTrack = localStream.getAudioTracks()[0];
        if (audioTrack) {
          peerConnectionsRef.current.forEach((_, participantId) => {
            signalNegotiation(participantId, false);
          });
        }
      }
    },
    [localStream, toggleAudioRaw, signalNegotiation]
  );

  // Toggle video
  const toggleVideo = useCallback(
    (enabled: boolean) => {
      toggleVideoRaw(enabled);
      // Signal renegotiation if we have a local stream (don't force offerer - just track enable/disable)
      if (localStream) {
        const videoTrack = localStream.getVideoTracks()[0];
        if (videoTrack) {
          peerConnectionsRef.current.forEach((_, participantId) => {
            signalNegotiation(participantId, false);
          });
        }
      }
    },
    [toggleVideoRaw, localStream, signalNegotiation]
  );

  // Start screen sharing
  const startScreenShare = useCallback(async () => {
    const stream = await startScreenShareRaw();
    if (stream) {
      screenShareActiveRef.current = true;
      // Notify other participants via socket
      if (socket) {
        socket.emit('meeting:screen-share:start', { participantId: localParticipantId });
      }
    }
  }, [startScreenShareRaw, socket, localParticipantId]);

  // Stop screen sharing
  const stopScreenShare = useCallback(() => {
    stopScreenShareRaw();
    screenShareActiveRef.current = false;
    // Notify other participants via socket
    if (socket) {
      socket.emit('meeting:screen-share:stop', { participantId: localParticipantId });
    }
  }, [stopScreenShareRaw, socket, localParticipantId]);

  // Add remote participant
  const addRemoteParticipant = useCallback(
    (participant: WebRTCParticipant) => {
      setRemoteParticipants((prev) => {
        const next = new Map(prev);
        next.set(participant.participantId, {
          ...participant,
          stream: participant.stream || null,
          screenStream: null,
          isLocal: false,
        });
        return next;
      });

      // Create peer connection and signal offer (we are the offerer for new participants)
      const pc = getOrCreatePeerConnection(participant.participantId);
      // Enable auto ICE restart for this connection
      enableAutoIceRestart(participant.participantId);
      // If we have a local stream, add tracks to the new peer connection and negotiate
      if (localStream) {
        localStream.getTracks().forEach((track) => {
          pc.addTrack(track, localStream);
        });
        // Signal negotiation for this new connection
        signalNegotiation(participant.participantId, true);
      }
    },
    [getOrCreatePeerConnection, enableAutoIceRestart, localStream, signalNegotiation]
  );

  // Remove remote participant
  const removeRemoteParticipant = useCallback(
    (participantId: string) => {
      setRemoteParticipants((prev) => {
        const next = new Map(prev);
        next.delete(participantId);
        return next;
      });
      removePeerConnection(participantId);
    },
    [removePeerConnection]
  );

  // Update remote participant
  const updateRemoteParticipant = useCallback(
    (participantId: string, updates: Partial<WebRTCParticipant>) => {
      setRemoteParticipants((prev) => {
        const next = new Map(prev);
        const existing = next.get(participantId);
        if (existing) {
          next.set(participantId, { ...existing, ...updates });
        }
        return next;
      });
    },
    []
  );

  // Leave - cleanup everything
  const leave = useCallback(() => {
    cleanupLocalMedia();
    cleanupScreenShare();
    closeAll();
    setRemoteParticipants(new Map());
  }, [cleanupLocalMedia, cleanupScreenShare, closeAll]);

  // Build combined peers map for the return value
  const peers = useRef<Map<string, WebRTCParticipant>>(new Map());

  // Sync remoteParticipants to ref for use in callbacks
  useEffect(() => {
    peers.current = remoteParticipants;
  }, [remoteParticipants]);

  return {
    // Local media
    localStream,
    screenStream,
    localMediaError,
    screenShareError,
    isAudioEnabled,
    isVideoEnabled,
    isScreenSharing,
    isLocalMediaLoading,
    supportsScreenShare:
      typeof navigator !== 'undefined' &&
      !!navigator.mediaDevices &&
      !!navigator.mediaDevices.getDisplayMedia,

    // Remote peers
    peers: remoteParticipants,
    peerStates,

    // Actions
    startLocalMedia,
    toggleAudio,
    toggleVideo,
    startScreenShare,
    stopScreenShare,
    addRemoteParticipant,
    removeRemoteParticipant,
    updateRemoteParticipant,
    leave,
  };
}

export default useWebRTC;
