import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import socket from '../../../utils/socket';
import API from '../../../utils/api';
import { IncomingCall } from './IncomingCall';
import { ActiveCall } from './ActiveCall';

// ---------------------------------------------------------------------------
// Global call state.
//
// This provider is mounted once (in Layout) so that:
//   - an incoming call rings on EVERY page, not only the chat page;
//   - exactly one set of socket listeners exists for the whole app;
//   - ChatMain only has to call initiateCall() and read `status`.
//
// Protocol notes (must match server.js):
//   caller:   call:initiate -> call:calling(callId) -> call:offer
//   receiver: call:incoming -> (buffers offer) -> call:accept -> call:answer
//   both:     call:ice-candidate (either direction, after the remote
//             description is set; anything earlier is buffered locally)
//   server:   call:accept / call:reject / call:end / call:missed / call:error
//             are emitted to BOTH participants' user rooms, so every tab of
//             both users receives them. Events for call ids this tab does not
//             know are ignored, which is what keeps multi-tab behaviour sane.
// ---------------------------------------------------------------------------

export type CallType = 'voice' | 'video';
export type CallStatus =
  | 'idle'
  | 'calling'
  | 'ringing'
  | 'connecting'
  | 'connected'
  | 'ended'
  | 'missed'
  | 'rejected'
  | 'busy'
  | 'failed';

const ACTIVE_STATUSES: CallStatus[] = ['calling', 'ringing', 'connecting', 'connected'];
const TERMINAL_STATUSES: CallStatus[] = ['ended', 'missed', 'rejected', 'busy', 'failed'];

// Used only when the ICE configuration endpoint is unreachable: public STUN
// keeps same-network calls working. TURN never falls back to hardcoded values.
const FALLBACK_ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302'] },
];

const fetchIceServers = async (): Promise<RTCIceServer[]> => {
  try {
    const response = await API.get('/chats/ice-servers');
    const servers = response.data?.iceServers;
    if (Array.isArray(servers) && servers.length > 0) {
      return servers as RTCIceServer[];
    }
  } catch (error) {
    console.warn('Could not fetch ICE configuration; falling back to public STUN.', error);
  }
  return FALLBACK_ICE_SERVERS;
};

interface CallPeer {
  id: string;
  name: string;
  photo: string | null;
}

interface CallContextValue {
  status: CallStatus;
  callType: CallType;
  callId: string | null;
  peer: CallPeer | null;
  duration: number | null;
  error: string | null;
  connectionState: RTCPeerConnectionState | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isMuted: boolean;
  isVideoOff: boolean;
  initiateCall: (
    receiverId: string,
    callType: CallType,
    peer?: { name?: string; photo?: string | null },
  ) => Promise<void>;
  acceptCall: () => Promise<void>;
  rejectCall: () => void;
  endCall: () => void;
  closeCall: () => void;
  toggleAudio: () => void;
  toggleVideo: () => void;
}

const CallContext = createContext<CallContextValue | undefined>(undefined);

export const useCall = (): CallContextValue => {
  const context = useContext(CallContext);
  if (!context) {
    throw new Error('useCall must be used within a CallProvider');
  }
  return context;
};

export const CallProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatusState] = useState<CallStatus>('idle');
  const [callType, setCallTypeState] = useState<CallType>('voice');
  const [callId, setCallIdState] = useState<string | null>(null);
  const [peer, setPeerState] = useState<CallPeer | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<RTCPeerConnectionState | null>(null);
  const [localStream, setLocalStreamState] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStreamState] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);

  // Refs mirror the values the socket handlers need so those handlers can be
  // registered exactly once without capturing stale state.
  const statusRef = useRef<CallStatus>('idle');
  const callIdRef = useRef<string | null>(null);
  const callTypeRef = useRef<CallType>('voice');
  const peerRef = useRef<CallPeer | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingOfferRef = useRef<RTCSessionDescriptionInit | null>(null);
  const pendingRemoteCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const remoteDescriptionSetRef = useRef(false);
  const durationTimerRef = useRef<number | null>(null);
  const hadConnectionRef = useRef(false);

  const setStatus = useCallback((next: CallStatus) => {
    statusRef.current = next;
    setStatusState(next);
  }, []);

  const setCallType = useCallback((next: CallType) => {
    callTypeRef.current = next;
    setCallTypeState(next);
  }, []);

  const setCallId = useCallback((next: string | null) => {
    callIdRef.current = next;
    setCallIdState(next);
  }, []);

  const setPeer = useCallback((next: CallPeer | null) => {
    peerRef.current = next;
    setPeerState(next);
  }, []);

  const clearDurationTimer = useCallback(() => {
    if (durationTimerRef.current !== null) {
      window.clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }
  }, []);

  const startDurationTimer = useCallback(() => {
    if (durationTimerRef.current !== null) return; // already counting
    setDuration(0);
    durationTimerRef.current = window.setInterval(() => {
      setDuration((previous) => (previous == null ? 1 : previous + 1));
    }, 1000);
  }, []);

  /** Release the peer connection, media tracks and buffered signaling. */
  const cleanupMedia = useCallback(() => {
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {
        // already closed
      }
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // track already ended
        }
      });
      localStreamRef.current = null;
    }
    setLocalStreamState(null);
    setRemoteStreamState(null);
    pendingOfferRef.current = null;
    pendingRemoteCandidatesRef.current = [];
    remoteDescriptionSetRef.current = false;
    setConnectionState(null);
    setIsMuted(false);
    setIsVideoOff(false);
  }, []);

  const resetToIdle = useCallback(() => {
    clearDurationTimer();
    cleanupMedia();
    setCallId(null);
    setPeer(null);
    setDuration(null);
    setError(null);
    setCallType('voice');
    setStatus('idle');
  }, [cleanupMedia, clearDurationTimer, setCallId, setCallType, setPeer, setStatus]);

  /**
   * Enter a terminal state: media is torn down but peer name / duration /
   * error are kept so the overlay can still explain what happened.
   * callId is cleared so any late duplicate events are ignored.
   */
  const finishCall = useCallback(
    (next: Exclude<CallStatus, 'idle'>, options: { error?: string | null } = {}) => {
      clearDurationTimer();
      cleanupMedia();
      setCallId(null);
      setError(options.error ?? null);
      setStatus(next);
    },
    [cleanupMedia, clearDurationTimer, setCallId, setStatus],
  );

  const flushRemoteCandidates = useCallback(async () => {
    const pc = pcRef.current;
    if (!pc) return;
    const queued = pendingRemoteCandidatesRef.current.splice(0);
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (caught) {
        console.warn('Could not add buffered ICE candidate:', caught);
      }
    }
  }, []);

  const createPeerConnection = useCallback(() => {
    const pc = new RTCPeerConnection({
      iceServers: FALLBACK_ICE_SERVERS, // replaced below by the fetched config
    });
    return pc;
  }, []);

  // The real ICE config is fetched per call and stored here before the peer
  // connection is created (initiateCall / acceptCall both await it first).
  const iceServersRef = useRef<RTCIceServer[]>(FALLBACK_ICE_SERVERS);

  const buildPeerConnection = useCallback(() => {
    const pc = new RTCPeerConnection({ iceServers: iceServersRef.current });

    // Attach the local microphone/camera. Without this the offer would carry
    // no m-lines at all: ICE would never gather a candidate and the
    // connection could never reach "connected". If local media is somehow
    // missing, still open receive-only transceivers so the peer's media has
    // somewhere to land instead of the call silently doing nothing.
    const local = localStreamRef.current;
    if (local && local.getTracks().length > 0) {
      local.getTracks().forEach((track) => pc.addTrack(track, local));
    } else {
      pc.addTransceiver('audio', { direction: 'recvonly' });
      if (callTypeRef.current === 'video') {
        pc.addTransceiver('video', { direction: 'recvonly' });
      }
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && callIdRef.current) {
        socket.emit('call:ice-candidate', {
          callId: callIdRef.current,
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (event) => {
      setRemoteStreamState((previous) => {
        const tracks = [...(previous ? previous.getTracks() : []), event.track];
        const unique: MediaStreamTrack[] = [];
        const seen = new Set<string>();
        for (const track of tracks) {
          if (!seen.has(track.id)) {
            seen.add(track.id);
            unique.push(track);
          }
        }
        return new MediaStream(unique);
      });
    };

    pc.onconnectionstatechange = () => {
      setConnectionState(pc.connectionState);
      if (pc.connectionState === 'connected') {
        if (statusRef.current === 'calling' || statusRef.current === 'connecting') {
          setStatus('connected');
        }
      } else if (pc.connectionState === 'failed') {
        if (ACTIVE_STATUSES.includes(statusRef.current)) {
          const id = callIdRef.current;
          // Tell the peer first (our own echo is ignored: finishCall clears
          // the id), then surface a meaningful message locally.
          if (id) socket.emit('call:end', { callId: id });
          finishCall('failed', {
            error:
              'Could not establish a media connection. Check your network or TURN configuration.',
          });
        }
      }
    };

    pcRef.current = pc;
    return pc;
  }, [finishCall, setStatus]);

  const applyRemoteOffer = useCallback(
    async (sdp: RTCSessionDescriptionInit) => {
      const pc = pcRef.current;
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        remoteDescriptionSetRef.current = true;
        await flushRemoteCandidates();
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (callIdRef.current) {
          socket.emit('call:answer', { callId: callIdRef.current, sdp: answer });
        }
      } catch (caught) {
        console.error('Could not answer the call:', caught);
        if (ACTIVE_STATUSES.includes(statusRef.current)) {
          finishCall('failed', { error: 'Could not complete the call handshake.' });
        }
      }
    },
    [finishCall, flushRemoteCandidates],
  );

  // -------------------------------------------------------------------------
  // Socket listeners — registered once; every handler reads refs only.
  // -------------------------------------------------------------------------
  useEffect(() => {
    const handleIncoming = (payload: {
      callId?: string;
      callerId?: string;
      callerName?: string;
      callerPhoto?: string | null;
      callType?: string;
    }) => {
      if (!payload?.callId || !payload.callerId) return;
      const current = statusRef.current;
      // Already in a call (any state but a finished one): never hijack it.
      if (current !== 'idle' && !TERMINAL_STATUSES.includes(current)) return;
      if (current !== 'idle') resetToIdle(); // clear leftovers from the previous call

      setCallId(payload.callId);
      setCallType(payload.callType === 'video' ? 'video' : 'voice');
      setPeer({
        id: payload.callerId,
        name: payload.callerName || 'A teammate',
        photo: payload.callerPhoto || null,
      });
      pendingOfferRef.current = null;
      pendingRemoteCandidatesRef.current = [];
      remoteDescriptionSetRef.current = false;
      setDuration(null);
      setError(null);
      setStatus('ringing');
    };

    const handleCalling = (payload: { callId?: string; receiverName?: string }) => {
      if (!payload?.callId) return;
      if (statusRef.current !== 'calling') {
        // The user cancelled between initiate and this reply: make sure the
        // server-side call is torn down instead of ringing forever.
        socket.emit('call:reject', { callId: payload.callId });
        return;
      }
      setCallId(payload.callId);
      if (payload.receiverName && peerRef.current) {
        setPeer({ ...peerRef.current, name: payload.receiverName });
      }

      // Create the peer connection only now: the call id is known, so every
      // ICE candidate generated from here on can be relayed immediately.
      (async () => {
        try {
          const pc = buildPeerConnection();
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          if (callIdRef.current && statusRef.current === 'calling') {
            socket.emit('call:offer', { callId: callIdRef.current, sdp: offer });
          }
        } catch (caught) {
          console.error('Could not create the call offer:', caught);
          finishCall('failed', { error: 'Could not start the call.' });
        }
      })();
    };

    const handleAccept = (payload: { callId?: string }) => {
      if (!payload?.callId || payload.callId !== callIdRef.current) return;
      const current = statusRef.current;
      if (current === 'ringing') {
        // Another tab of this user answered first: just dismiss our ring.
        resetToIdle();
        return;
      }
      if (current === 'calling') {
        const pc = pcRef.current;
        setStatus(pc && pc.connectionState === 'connected' ? 'connected' : 'connecting');
      }
      startDurationTimer();
    };

    const handleOffer = (payload: { callId?: string; sdp?: RTCSessionDescriptionInit }) => {
      if (!payload?.callId || payload.callId !== callIdRef.current || !payload.sdp) return;
      if (!pcRef.current) {
        // Receiver has not accepted yet: keep the offer for acceptCall().
        pendingOfferRef.current = payload.sdp;
        return;
      }
      void applyRemoteOffer(payload.sdp);
    };

    const handleAnswer = async (payload: { callId?: string; sdp?: RTCSessionDescriptionInit }) => {
      if (!payload?.callId || payload.callId !== callIdRef.current || !payload.sdp) return;
      const pc = pcRef.current;
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        remoteDescriptionSetRef.current = true;
        await flushRemoteCandidates();
      } catch (caught) {
        console.error('Could not apply the call answer:', caught);
        finishCall('failed', { error: 'Could not complete the call handshake.' });
      }
    };

    const handleRemoteCandidate = async (payload: {
      callId?: string;
      candidate?: RTCIceCandidateInit;
    }) => {
      if (!payload?.callId || payload.callId !== callIdRef.current || !payload.candidate) return;
      const pc = pcRef.current;
      if (pc && remoteDescriptionSetRef.current) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
        } catch (caught) {
          console.warn('Could not add ICE candidate:', caught);
        }
      } else {
        // Arrived before the remote description: buffer, flush after applying.
        pendingRemoteCandidatesRef.current.push(payload.candidate);
      }
    };

    const handleRemoteTerminal = (
      payload: { callId?: string },
      terminal: Exclude<CallStatus, 'idle'>,
    ) => {
      if (!payload?.callId || payload.callId !== callIdRef.current) return;
      const current = statusRef.current;
      if (current === 'ringing') {
        // The peer cancelled / timed out, or another tab handled it.
        resetToIdle();
        return;
      }
      if (!ACTIVE_STATUSES.includes(current)) return; // already finished here
      finishCall(terminal);
    };

    const handleMissed = (payload: { callId?: string }) => handleRemoteTerminal(payload, 'missed');
    const handleReject = (payload: { callId?: string }) => handleRemoteTerminal(payload, 'rejected');
    const handleEnd = (payload: { callId?: string }) => handleRemoteTerminal(payload, 'ended');

    const handleError = (payload: { code?: string; message?: string }) => {
      if (!ACTIVE_STATUSES.includes(statusRef.current)) return;
      const message = payload?.message || 'The call could not be completed.';
      const busy = payload?.code === 'caller_busy' || payload?.code === 'receiver_busy';
      finishCall(busy ? 'busy' : 'failed', { error: message });
    };

    // After a reconnect the server may have ended this call while we were
    // away (its disconnect handler runs, and we missed the emitted event).
    const handleProbeResult = (payload: { callId?: string; active?: boolean }) => {
      if (!payload?.callId || payload.callId !== callIdRef.current) return;
      if (!payload.active && ACTIVE_STATUSES.includes(statusRef.current)) {
        finishCall('ended', { error: 'Connection lost — the call was dropped.' });
      }
    };

    const handleDisconnect = () => {
      const current = statusRef.current;
      if (current === 'ringing') {
        // Ringing depends on live signaling; without it the ring is dead.
        resetToIdle();
      } else if (current === 'calling' && !callIdRef.current) {
        // Never even learned the call id: nothing to probe, just fail.
        finishCall('failed', { error: 'Connection lost before the call started.' });
      }
      // Active calls are reconciled by the probe on reconnect (handleConnect).
    };

    const handleConnect = () => {
      if (!hadConnectionRef.current) {
        hadConnectionRef.current = true;
        return;
      }
      if (ACTIVE_STATUSES.includes(statusRef.current) && callIdRef.current) {
        socket.emit('call:probe', { callId: callIdRef.current });
      }
    };

    socket.on('call:incoming', handleIncoming);
    socket.on('call:calling', handleCalling);
    socket.on('call:accept', handleAccept);
    socket.on('call:offer', handleOffer);
    socket.on('call:answer', handleAnswer);
    socket.on('call:ice-candidate', handleRemoteCandidate);
    socket.on('call:missed', handleMissed);
    socket.on('call:reject', handleReject);
    socket.on('call:end', handleEnd);
    socket.on('call:error', handleError);
    socket.on('call:probe:result', handleProbeResult);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect', handleConnect);

    return () => {
      socket.off('call:incoming', handleIncoming);
      socket.off('call:calling', handleCalling);
      socket.off('call:accept', handleAccept);
      socket.off('call:offer', handleOffer);
      socket.off('call:answer', handleAnswer);
      socket.off('call:ice-candidate', handleRemoteCandidate);
      socket.off('call:missed', handleMissed);
      socket.off('call:reject', handleReject);
      socket.off('call:end', handleEnd);
      socket.off('call:error', handleError);
      socket.off('call:probe:result', handleProbeResult);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect', handleConnect);
    };
  }, [
    applyRemoteOffer,
    buildPeerConnection,
    finishCall,
    flushRemoteCandidates,
    resetToIdle,
    setCallId,
    setCallType,
    setPeer,
    setStatus,
    startDurationTimer,
  ]);

  // -------------------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------------------

  const initiateCall = useCallback(
    async (
      receiverId: string,
      type: CallType,
      peerInfo: { name?: string; photo?: string | null } = {},
    ) => {
      if (statusRef.current !== 'idle' || !receiverId) return;
      setCallType(type);
      setPeer({
        id: receiverId,
        name: peerInfo.name || 'Your teammate',
        photo: peerInfo.photo || null,
      });
      setCallId(null);
      setDuration(null);
      setError(null);
      pendingOfferRef.current = null;
      pendingRemoteCandidatesRef.current = [];
      remoteDescriptionSetRef.current = false;
      setStatus('calling');

      try {
        // Fresh (short-lived) TURN credentials for this call.
        iceServersRef.current = await fetchIceServers();
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: type === 'video',
        });
        localStreamRef.current = stream;
        setLocalStreamState(stream);
        setIsMuted(false);
        setIsVideoOff(false);
      } catch (caught) {
        const message =
          caught && (caught as DOMException).name === 'NotAllowedError'
            ? 'Microphone/camera permission was denied.'
            : 'Could not access the microphone/camera.';
        finishCall('failed', { error: message });
        return;
      }

      // Only ring the peer once local media is actually ready: a permission
      // denial must not leave the other side ringing a call we cannot take.
      socket.emit('call:initiate', { receiverId, callType: type });
    },
    [finishCall, setCallId, setCallType, setPeer, setStatus],
  );

  const acceptCall = useCallback(async () => {
    const id = callIdRef.current;
    if (!id || statusRef.current !== 'ringing') return;
    const type = callTypeRef.current;

    try {
      iceServersRef.current = await fetchIceServers();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: type === 'video',
      });
      localStreamRef.current = stream;
      setLocalStreamState(stream);
      setIsMuted(false);
      setIsVideoOff(false);
    } catch {
      // Cannot take the call: decline so the caller is not left hanging.
      socket.emit('call:reject', { callId: id });
      finishCall('failed', {
        error: 'Microphone/camera permission was denied, so the call was declined.',
      });
      return;
    }

    buildPeerConnection();
    setStatus('connecting');
    socket.emit('call:accept', { callId: id });

    // The offer may have arrived while we were still ringing (it is relayed
    // as soon as the caller creates it, which is before we accept).
    const pending = pendingOfferRef.current;
    if (pending) {
      pendingOfferRef.current = null;
      await applyRemoteOffer(pending);
    }
  }, [applyRemoteOffer, buildPeerConnection, finishCall, setCallType, setStatus]);

  const rejectCall = useCallback(() => {
    const id = callIdRef.current;
    if (id && statusRef.current === 'ringing') {
      socket.emit('call:reject', { callId: id });
    }
    resetToIdle();
  }, [resetToIdle]);

  const endCall = useCallback(() => {
    const current = statusRef.current;
    const id = callIdRef.current;
    if (current === 'idle') return;
    if (id) {
      if (current === 'calling' || current === 'ringing') {
        socket.emit('call:reject', { callId: id }); // cancel before answer
      } else {
        socket.emit('call:end', { callId: id });
      }
    }
    // The person who presses the button closes immediately; the peer receives
    // the server event and shows the terminal overlay with the duration.
    resetToIdle();
  }, [resetToIdle]);

  const toggleAudio = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const tracks = stream.getAudioTracks();
    if (!tracks.length) return;
    const nextEnabled = !(tracks[0].enabled ?? true);
    tracks.forEach((track) => {
      track.enabled = nextEnabled;
    });
    setIsMuted(!nextEnabled);
  }, []);

  const toggleVideo = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const tracks = stream.getVideoTracks();
    if (!tracks.length) return;
    const nextEnabled = !(tracks[0].enabled ?? true);
    tracks.forEach((track) => {
      track.enabled = nextEnabled;
    });
    setIsVideoOff(!nextEnabled);
  }, []);

  // Release everything if the provider unmounts (logout / route teardown).
  useEffect(
    () => () => {
      clearDurationTimer();
      cleanupMedia();
    },
    [cleanupMedia, clearDurationTimer],
  );

  const value = useMemo<CallContextValue>(
    () => ({
      status,
      callType,
      callId,
      peer,
      duration,
      error,
      connectionState,
      localStream,
      remoteStream,
      isMuted,
      isVideoOff,
      initiateCall,
      acceptCall,
      rejectCall,
      endCall,
      closeCall: resetToIdle,
      toggleAudio,
      toggleVideo,
    }),
    [
      status,
      callType,
      callId,
      peer,
      duration,
      error,
      connectionState,
      localStream,
      remoteStream,
      isMuted,
      isVideoOff,
      initiateCall,
      acceptCall,
      rejectCall,
      endCall,
      resetToIdle,
      toggleAudio,
      toggleVideo,
    ],
  );

  const showIncoming = status === 'ringing' && peer !== null;
  const showActive =
    status !== 'idle' && status !== 'ringing' && TERMINAL_STATUSES.concat(['calling', 'connecting', 'connected']).includes(status);

  return (
    <CallContext.Provider value={value}>
      {children}
      {showIncoming && peer && (
        <IncomingCall
          isOpen
          callType={callType}
          callerName={peer.name}
          callerPhoto={peer.photo}
          onAccept={acceptCall}
          onReject={rejectCall}
          onClose={rejectCall}
        />
      )}
      {showActive && (
        <ActiveCall
          isOpen
          callType={callType}
          status={status as Exclude<CallStatus, 'idle' | 'ringing'>}
          peerName={peer?.name || 'Your teammate'}
          peerPhoto={peer?.photo ?? null}
          duration={duration}
          error={error}
          connectionState={connectionState}
          isMuted={isMuted}
          isVideoOff={isVideoOff}
          localStream={localStream}
          remoteStream={remoteStream}
          onToggleAudio={toggleAudio}
          onToggleVideo={toggleVideo}
          onEndCall={endCall}
          onClose={resetToIdle}
        />
      )}
    </CallContext.Provider>
  );
};

export default CallProvider;
