import {
  useState,
  useRef,
  useCallback,
  useEffect,
} from 'react';
import type { Socket } from 'socket.io-client';

export interface PeerConnectionState {
  participantId: string;
  connectionState: RTCPeerConnectionState;
  iceConnectionState: RTCIceConnectionState;
  signalingState: RTCSignalingState;
  hasLocalVideo: boolean;
  hasRemoteVideo: boolean;
  hasRemoteAudio: boolean;
}

// Backend returns { iceServers: RTCIceServer[], credentialMode, ttlSeconds, expiresAt }
  // but we only need the iceServers array. Accept both formats for flexibility.
  export type IceServersInput = RTCIceServer[] | { iceServers: RTCIceServer[] } | null | undefined;

export interface UsePeerConnectionsOptions {
    socket: Socket | null;
    localStream: MediaStream | null;
    iceServers: IceServersInput;
    participantId: string;
    onRemoteTrack?: (participantId: string, track: MediaStreamTrack, stream: MediaStream) => void;
    onRemoteStreamRemoved?: (participantId: string) => void;
    onConnectionStateChange?: (participantId: string, state: PeerConnectionState) => void;
    onError?: (participantId: string, error: string) => void;
  }

export function usePeerConnections(options: UsePeerConnectionsOptions) {
  const {
    socket,
    localStream,
    iceServers,
    participantId: localParticipantId,
    onRemoteTrack,
    onRemoteStreamRemoved,
    onConnectionStateChange,
    onError,
  } = options;

  const [peers, setPeers] = useState<Map<string, RTCPeerConnection>>(new Map());
  const [peerStates, setPeerStates] = useState<Map<string, PeerConnectionState>>(new Map());

  // Helper to extract iceServers array from either an array or the full backend response object
  const normalizeIceServers = useCallback((servers: RTCIceServer[] | { iceServers: RTCIceServer[] } | null | undefined): RTCIceServer[] => {
    if (!servers) return [{ urls: ['stun:stun.l.google.com:19302'] }];
    if (Array.isArray(servers)) return servers;
    if (servers && typeof servers === 'object' && 'iceServers' in servers && Array.isArray(servers.iceServers)) {
      return servers.iceServers;
    }
    return [{ urls: ['stun:stun.l.google.com:19302'] }];
  }, []);

  // Refs for current state (avoid stale closures in callbacks)
  const localStreamRef = useRef<MediaStream | null>(localStream);
  const iceServersRef = useRef<RTCIceServer[]>(normalizeIceServers(iceServers));
  const pendingCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const negotiatingRef = useRef<Map<string, boolean>>(new Map());
  const needNegotiationRef = useRef<Set<string>>(new Set());
  const isOffererRef = useRef<Set<string>>(new Set());
  const isMakingOfferRef = useRef<Set<string>>(new Set());
  const ignoreOfferRef = useRef<Set<string>>(new Set());
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());

  // Update refs when props change
  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  useEffect(() => {
    iceServersRef.current = normalizeIceServers(iceServers);
  }, [iceServers, normalizeIceServers]);

  // Keep peersRef in sync with peers state
  useEffect(() => {
    peersRef.current = peers;
  }, [peers]);

  // Create RTCPeerConnection config
  const getPCConfig = useCallback((): RTCConfiguration => {
    // Defensive: ensure iceServers is always an iterable array
    const servers = iceServersRef.current;
    const normalizedServers = Array.isArray(servers) ? servers : [{ urls: ['stun:stun.l.google.com:19302'] }];
    return {
      iceServers: normalizedServers,
      iceCandidatePoolSize: 10,
      bundlePolicy: 'balanced',
      rtcpMuxPolicy: 'require',
    };
  }, []);

  // Get or create a peer connection for a participant
  const getOrCreatePeerConnection = useCallback(
    (remoteParticipantId: string): RTCPeerConnection => {
      const existing = peersRef.current.get(remoteParticipantId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(getPCConfig());

      // Add local tracks to the peer connection
      const localStream = localStreamRef.current;
      if (localStream) {
        console.log(`[peer] Adding local tracks to new connection for ${remoteParticipantId}`);
        localStream.getTracks().forEach((track) => {
          pc.addTrack(track, localStream);
        });
      } else {
        console.log(`[peer] No local stream available yet for ${remoteParticipantId}, will add when stream is ready`);
      }

      // ICE candidate gathering
      pc.onicecandidate = (event) => {
        if (event.candidate && socket) {
          socket.emit('webrtc:ice-candidate', {
            targetParticipantId: remoteParticipantId,
            candidate: event.candidate,
          });
        }
      };

      // Connection state change
      pc.onconnectionstatechange = () => {
        console.log(`[peer] connectionstatechange with ${remoteParticipantId}: ${pc.connectionState}`);
        setPeerStates((prev) => {
          const next = new Map(prev);
          next.set(remoteParticipantId, {
            ...(next.get(remoteParticipantId) || {
              participantId: remoteParticipantId,
              connectionState: 'new',
              iceConnectionState: 'new',
              signalingState: pc.signalingState,
              hasLocalVideo: false,
              hasRemoteVideo: false,
              hasRemoteAudio: false,
            }),
            connectionState: pc.connectionState,
            iceConnectionState: pc.iceConnectionState,
            signalingState: pc.signalingState,
          });
          return next;
        });
        onConnectionStateChange?.(
          remoteParticipantId,
          {
            participantId: remoteParticipantId,
            connectionState: pc.connectionState,
            iceConnectionState: pc.iceConnectionState,
            signalingState: pc.signalingState,
            hasLocalVideo: false,
            hasRemoteVideo: false,
            hasRemoteAudio: false,
          }
        );
      };

      // ICE connection state change
      pc.oniceconnectionstatechange = () => {
        console.log(`[peer] iceconnectionstatechange with ${remoteParticipantId}: ${pc.iceConnectionState}`);
        setPeerStates((prev) => {
          const next = new Map(prev);
          next.set(remoteParticipantId, {
            ...(next.get(remoteParticipantId) || {
              participantId: remoteParticipantId,
              connectionState: 'new',
              iceConnectionState: 'new',
              signalingState: pc.signalingState,
              hasLocalVideo: false,
              hasRemoteVideo: false,
              hasRemoteAudio: false,
            }),
            iceConnectionState: pc.iceConnectionState,
          });
          return next;
        });
      };

      // Signaling state change
      pc.onsignalingstatechange = () => {
        setPeerStates((prev) => {
          const next = new Map(prev);
          next.set(remoteParticipantId, {
            ...(next.get(remoteParticipantId) || {
              participantId: remoteParticipantId,
              connectionState: 'new',
              iceConnectionState: 'new',
              signalingState: pc.signalingState,
              hasLocalVideo: false,
              hasRemoteVideo: false,
              hasRemoteAudio: false,
            }),
            signalingState: pc.signalingState,
          });
          return next;
        });
      };

      // Track added by remote peer
      pc.ontrack = (event) => {
        const track = event.track;
        const remoteStream = event.streams[0] || new MediaStream([track]);

        console.log(`[peer] ontrack from ${remoteParticipantId}: ${track.kind} track received`);

        setPeerStates((prev) => {
          const next = new Map(prev);
          const current = next.get(remoteParticipantId) || {
            participantId: remoteParticipantId,
            connectionState: pc.connectionState,
            iceConnectionState: pc.iceConnectionState,
            signalingState: pc.signalingState,
            hasLocalVideo: false,
            hasRemoteVideo: false,
            hasRemoteAudio: false,
          };
          if (track.kind === 'video') current.hasRemoteVideo = true;
          if (track.kind === 'audio') current.hasRemoteAudio = true;
          next.set(remoteParticipantId, current);
          return next;
        });

        onRemoteTrack?.(remoteParticipantId, track, remoteStream);

        // Handle track removal
        track.addEventListener('ended', () => {
          console.log(`[peer] track ended from ${remoteParticipantId}: ${track.kind}`);
          setPeerStates((prev) => {
            const next = new Map(prev);
            const current = next.get(remoteParticipantId) || {
              participantId: remoteParticipantId,
              connectionState: 'new',
              iceConnectionState: 'new',
              signalingState: pc.signalingState,
              hasLocalVideo: false,
              hasRemoteVideo: false,
              hasRemoteAudio: false,
            };
            if (track.kind === 'video') current.hasRemoteVideo = false;
            if (track.kind === 'audio') current.hasRemoteAudio = false;
            next.set(remoteParticipantId, current);
            return next;
          });
          onRemoteStreamRemoved?.(remoteParticipantId);
        });
      };

      // Data channel (optional, for future use)
      pc.ondatachannel = (event) => {
        console.log(`[peer] data channel opened with ${remoteParticipantId}`);
      };

      // Connection failed
      pc.onicecandidateerror = (event) => {
        console.error(`[peer] ICE candidate error with ${remoteParticipantId}:`, event.errorText);
        onError?.(remoteParticipantId, event.errorText || 'ICE candidate error');
      };

      setPeers((prev) => {
        const next = new Map(prev);
        next.set(remoteParticipantId, pc);
        return next;
      });

      negotiatingRef.current.set(remoteParticipantId, false);
      needNegotiationRef.current.delete(remoteParticipantId);
      isOffererRef.current.delete(remoteParticipantId);

      return pc;
    },
    [peers, socket, getPCConfig, onRemoteTrack, onRemoteStreamRemoved, onConnectionStateChange, onError]
  );

  // Remove a peer connection
  const removePeerConnection = useCallback(
    (remoteParticipantId: string) => {
      const pc = peersRef.current.get(remoteParticipantId);
      if (pc) {
        pc.close();
      }
      setPeers((prev) => {
        const next = new Map(prev);
        next.delete(remoteParticipantId);
        return next;
      });
      setPeerStates((prev) => {
        const next = new Map(prev);
        next.delete(remoteParticipantId);
        return next;
      });
      pendingCandidatesRef.current.delete(remoteParticipantId);
      negotiatingRef.current.delete(remoteParticipantId);
      needNegotiationRef.current.delete(remoteParticipantId);
      isOffererRef.current.delete(remoteParticipantId);
    },
    [peers]
  );

  // Close all peer connections
  const closeAll = useCallback(() => {
    peersRef.current.forEach((pc, participantId) => {
      pc.close();
      setPeerStates((prev) => {
        const next = new Map(prev);
        next.delete(participantId);
        return next;
      });
    });
    setPeers(new Map());
    pendingCandidatesRef.current.clear();
    negotiatingRef.current.clear();
    needNegotiationRef.current.clear();
    isOffererRef.current.clear();
  }, []);

  // Handle incoming offer (perfect negotiation pattern)
  const handleOffer = useCallback(
    async (fromParticipantId: string, offer: RTCSessionDescriptionInit) => {
      const pc = getOrCreatePeerConnection(fromParticipantId);

      // If we're already making an offer, ignore this one (perfect negotiation)
      if (isMakingOfferRef.current.has(fromParticipantId)) {
        ignoreOfferRef.current.add(fromParticipantId);
        return;
      }

      // Set remote description first
      await pc.setRemoteDescription(new RTCSessionDescription(offer));

      // Apply any buffered ICE candidates
      const pending = pendingCandidatesRef.current.get(fromParticipantId) || [];
      for (const candidate of pending) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
          console.error(`[peer] Failed to add buffered ICE candidate:`, err);
        }
      }
      pendingCandidatesRef.current.set(fromParticipantId, []);

      // Create answer
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      if (socket) {
        socket.emit('webrtc:answer', {
          targetParticipantId: fromParticipantId,
          answer: pc.localDescription!,
        });
      }
      negotiatingRef.current.set(fromParticipantId, false);
      needNegotiationRef.current.delete(fromParticipantId);
    },
    [socket, getOrCreatePeerConnection]
  );

  // Handle incoming answer
  const handleAnswer = useCallback(
    async (fromParticipantId: string, answer: RTCSessionDescriptionInit) => {
      const pc = peersRef.current.get(fromParticipantId);
      if (!pc) {
        onError?.(fromParticipantId, 'No peer connection found for answer');
        return;
      }

      if (pc.signalingState === 'have-local-offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
        negotiatingRef.current.set(fromParticipantId, false);
        needNegotiationRef.current.delete(fromParticipantId);
      }
    },
    [onError]
  );

  // Handle incoming ICE candidate
  const handleIceCandidate = useCallback(
    async (fromParticipantId: string, candidate: RTCIceCandidateInit) => {
      const pc = peersRef.current.get(fromParticipantId);
      if (!pc) {
        // Peer connection not yet created, buffer the candidate
        const pending = pendingCandidatesRef.current.get(fromParticipantId) || [];
        pending.push(candidate);
        pendingCandidatesRef.current.set(fromParticipantId, pending);
        return;
      }

      if (pc.remoteDescription) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
          console.error(`[peer] Failed to add ICE candidate:`, err);
        }
      } else {
        // Remote description not set yet, buffer the candidate
        const pending = pendingCandidatesRef.current.get(fromParticipantId) || [];
        pending.push(candidate);
        pendingCandidatesRef.current.set(fromParticipantId, pending);
      }
    },
    [onError]
  );

  // Negotiate with a peer (perfect negotiation pattern)
  const negotiate = useCallback(
    async (remoteParticipantId: string, isOfferer: boolean = false) => {
      const pc = peersRef.current.get(remoteParticipantId);
      if (!pc) return;

      // Prevent concurrent negotiations
      if (negotiatingRef.current.get(remoteParticipantId)) {
        needNegotiationRef.current.add(remoteParticipantId);
        return;
      }
      negotiatingRef.current.set(remoteParticipantId, true);

      if (isOfferer) {
        isOffererRef.current.add(remoteParticipantId);
        isMakingOfferRef.current.add(remoteParticipantId);
      }

      try {
        if (isOfferer) {
          const offer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: true,
          });
          await pc.setLocalDescription(offer);

          if (socket) {
            socket.emit('webrtc:offer', {
              targetParticipantId: remoteParticipantId,
              offer: pc.localDescription!,
            });
          }
        } else {
          // Answerer: wait for remote description to be set via handleOffer
          // The offer handler creates the answer automatically
        }
      } catch (err) {
        console.error(`[peer] Negotiation error with ${remoteParticipantId}:`, err);
        onError?.(remoteParticipantId, err instanceof Error ? err.message : 'Negotiation failed');
      } finally {
        if (isOfferer) {
          isMakingOfferRef.current.delete(remoteParticipantId);
        }
        negotiatingRef.current.set(remoteParticipantId, false);

        // Check if another negotiation was requested during this one
        if (needNegotiationRef.current.has(remoteParticipantId)) {
          needNegotiationRef.current.delete(remoteParticipantId);
          // Recursively negotiate again
          setTimeout(() => {
            negotiate(remoteParticipantId, isOffererRef.current.has(remoteParticipantId));
          }, 100);
        }
      }
    },
    [socket, onError]
  );

  // Signal that a peer connection needs renegotiation (e.g., track added/removed)
  const signalNegotiation = useCallback(
    (remoteParticipantId: string, isOfferer: boolean = false) => {
      // If we're currently making an offer, don't signal again to avoid glare
      if (isMakingOfferRef.current.has(remoteParticipantId)) {
        return;
      }
      needNegotiationRef.current.add(remoteParticipantId);
      negotiate(remoteParticipantId, isOfferer);
    },
    [negotiate]
  );

  // Handle ICE restart
  const handleIceRestart = useCallback(
    async (fromParticipantId: string) => {
      const pc = peersRef.current.get(fromParticipantId);
      if (!pc) return;

      try {
        const offer = await pc.createOffer({ iceRestart: true });
        await pc.setLocalDescription(offer);

        if (socket) {
          socket.emit('webrtc:offer', {
            targetParticipantId: fromParticipantId,
            offer: pc.localDescription!,
          });
        }
      } catch (err) {
        console.error(`[peer] ICE restart error with ${fromParticipantId}:`, err);
        onError?.(fromParticipantId, err instanceof Error ? err.message : 'ICE restart failed');
      }
    },
    [socket, onError]
  );

  // Auto ICE restart on connection failure
  const enableAutoIceRestart = useCallback(
    (remoteParticipantId: string) => {
      const pc = peersRef.current.get(remoteParticipantId);
      if (!pc) return;

      const checkAndRestart = () => {
        if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected') {
          console.log(`[peer] ICE connection ${pc.iceConnectionState} with ${remoteParticipantId}, initiating restart`);
          handleIceRestart(remoteParticipantId);
        }
      };

      pc.oniceconnectionstatechange = () => {
        checkAndRestart();
      };

      // Also check periodically
      const interval = setInterval(checkAndRestart, 10000);
      return () => clearInterval(interval);
    },
    [handleIceRestart]
  );

  // Add a track to all peer connections (for local media changes)
  const addTrackToAll = useCallback(
    (track: MediaStreamTrack, stream: MediaStream) => {
      peersRef.current.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === track.kind);
        if (sender) {
          sender.replaceTrack(track);
        } else {
          pc.addTrack(track, stream);
        }
      });
    },
    []
  );

  // Remove a track from all peer connections
  const removeTrackFromAll = useCallback(
    (trackKind: 'audio' | 'video') => {
      peersRef.current.forEach((pc) => {
        const senders = pc.getSenders().filter((s) => s.track?.kind === trackKind);
        senders.forEach((sender) => {
          try {
            pc.removeTrack(sender);
          } catch (err) {
            console.error(`[peer] Failed to remove ${trackKind} track:`, err);
          }
        });
      });
    },
    []
  );

  // Update local stream on all peer connections
  const updateLocalStream = useCallback(
    (newStream: MediaStream | null) => {
      localStreamRef.current = newStream;
      console.log(`[peer] updateLocalStream called, newStream=${!!newStream}, tracks=${newStream?.getTracks().length || 0}`);

      // Remove old tracks
      peersRef.current.forEach((pc, participantId) => {
        const senders = pc.getSenders();
        senders.forEach((sender) => {
          if (sender.track) {
            try {
              pc.removeTrack(sender);
            } catch (err) {
              console.error('[peer] Failed to remove old track:', err);
            }
          }
        });
      });

      // Add new tracks and signal renegotiation
      if (newStream) {
        newStream.getTracks().forEach((track) => {
          addTrackToAll(track, newStream);
        });
      }

      // Signal renegotiation to all peers (don't force offerer - let perfect negotiation handle it)
      peersRef.current.forEach((_, participantId) => {
        signalNegotiation(participantId, false);
      });
    },
    [addTrackToAll, signalNegotiation]
  );

  // Socket event listeners
  useEffect(() => {
    if (!socket) return;

    socket.on('webrtc:offer', (data: any) => {
      handleOffer(data.fromParticipantId, data.offer);
    });

    socket.on('webrtc:answer', (data: any) => {
      handleAnswer(data.fromParticipantId, data.answer);
    });

    socket.on('webrtc:ice-candidate', (data: any) => {
      handleIceCandidate(data.fromParticipantId, data.candidate);
    });

    socket.on('webrtc:ice-restart', (data: any) => {
      handleIceRestart(data.fromParticipantId);
    });

    return () => {
      socket.off('webrtc:offer');
      socket.off('webrtc:answer');
      socket.off('webrtc:ice-candidate');
      socket.off('webrtc:ice-restart');
    };
  }, [socket, handleOffer, handleAnswer, handleIceCandidate, handleIceRestart]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      closeAll();
    };
  }, [closeAll]);

  return {
    peers,
    peerStates,
    getOrCreatePeerConnection,
    removePeerConnection,
    closeAll,
    negotiate,
    signalNegotiation,
    handleIceRestart,
    enableAutoIceRestart,
    addTrackToAll,
    removeTrackFromAll,
    updateLocalStream,
    handleOffer,
    handleAnswer,
    handleIceCandidate,
  };
}

export default usePeerConnections;
