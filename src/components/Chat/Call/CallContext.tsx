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
import { startRingtone, startRingback, stopCallAudio } from './ringtone';
import {
  applySink,
  detectDeviceClass,
  EMPTY_OUTPUT_SUPPORT,
  pickLoudspeakerSink,
  probeOutputSupport,
  type DeviceClass,
  type OutputSupport,
} from './audioOutput';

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
/**
 * Local speaker/output mode for the CURRENT call only:
 * 'off' = the device's normal call output (also the desktop default),
 * 'on'  = loudspeaker-class output. Never sent over the socket.
 */
export type SpeakerMode = 'on' | 'off';
export type CallStatus =
  | 'idle'
  | 'calling'
  | 'ringing'
  | 'connecting'
  | 'connected'
  | 'ended'
  | 'cancelled'
  | 'missed'
  | 'rejected'
  | 'busy'
  | 'failed';

const ACTIVE_STATUSES: CallStatus[] = ['calling', 'ringing', 'connecting', 'connected'];
const TERMINAL_STATUSES: CallStatus[] = [
  'ended',
  'cancelled',
  'missed',
  'rejected',
  'busy',
  'failed',
];

// Used only when the ICE configuration endpoint is unreachable: public STUN
// keeps same-network calls working. TURN never falls back to hardcoded values.
const FALLBACK_ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302'] },
];

// Helper to extract iceServers array from either an array or the full backend response object
const normalizeIceServers = (servers: RTCIceServer[] | { iceServers: RTCIceServer[] } | null | undefined): RTCIceServer[] => {
  if (!servers) return FALLBACK_ICE_SERVERS;
  if (Array.isArray(servers)) return servers;
  if (servers && typeof servers === 'object' && 'iceServers' in servers && Array.isArray(servers.iceServers)) {
    return servers.iceServers;
  }
  return FALLBACK_ICE_SERVERS;
};

const fetchIceServers = async (): Promise<RTCIceServer[]> => {
  try {
    const response = await API.get('/chats/ice-servers');
    const servers = response.data?.iceServers;
    const normalized = normalizeIceServers(servers);
    if (normalized.length > 0) {
      return normalized;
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
  /** Account role (Employee / HR / Manager / Admin / SuperAdmin) — the user-type badge. */
  role?: string | null;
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
  /** Local output mode: 'on' = loudspeaker, 'off' = normal call output. */
  speakerMode: SpeakerMode;
  /** Probed output-routing capability for this device/browser. */
  speakerSupport: OutputSupport;
  /** Best-effort device class (never user-agent-only). */
  deviceClass: DeviceClass;
  /** True while the browser is blocking remote audio (autoplay policy). */
  autoplayBlocked: boolean;
  /** False once we learn the device has no second camera to switch to. */
  canSwitchCamera: boolean;
  initiateCall: (
    receiverId: string,
    callType: CallType,
    peer?: { name?: string; photo?: string | null; role?: string | null },
  ) => Promise<void>;
  acceptCall: () => Promise<void>;
  rejectCall: () => void;
  endCall: () => void;
  closeCall: () => void;
  toggleAudio: () => void;
  toggleVideo: () => void;
  /** Route remote audio to loudspeaker / back — LOCAL only, no socket. */
  toggleSpeaker: () => void;
  /** ActiveCall registers its live remote <audio>/<video> element here. */
  registerRemoteMedia: (el: HTMLMediaElement | null) => void;
  /** Autoplay was blocked for the remote element — show the unlock UI. */
  onAutoplayBlocked: () => void;
  /** Playback succeeded (often after a user gesture) — clear the prompt. */
  onAutoplayResumed: () => void;
  switchCamera: () => Promise<void>;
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
  const [speakerMode, setSpeakerModeState] = useState<SpeakerMode>('off');
  const [speakerSupport, setSpeakerSupportState] = useState<OutputSupport>(EMPTY_OUTPUT_SUPPORT);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [deviceClass] = useState<DeviceClass>(() => detectDeviceClass());
  const [canSwitchCamera, setCanSwitchCamera] = useState(true);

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

  // --- Smart speaker bookkeeping (Section 15, strictly LOCAL per device) ---
  /** Mirrors speakerMode for socket-free callbacks. */
  const speakerModeRef = useRef<SpeakerMode>('off');
  /** Last probed output capability (devicechange may refresh it). */
  const speakerSupportRef = useRef<OutputSupport>(EMPTY_OUTPUT_SUPPORT);
  /** Sink id of the loudspeaker-class device picked at probe time. */
  const loudspeakerSinkRef = useRef<string | null>(null);
  /** The live remote <audio>/<video> element registered by ActiveCall. */
  const remoteMediaRef = useRef<HTMLMediaElement | null>(null);

  // --- Reliability bookkeeping (ICE restart / reconnect grace period) ---
  /** True while THIS tab placed the call (only the caller may send offers). */
  const isCallerRef = useRef(false);
  /** Timer that tolerates a transient `disconnected` before reacting. */
  const disconnectGraceTimerRef = useRef<number | null>(null);
  /** One ICE-restart attempt per call, glare-free (caller-driven). */
  const iceRestartAttemptedRef = useRef(false);
  /** 8s window: if the restarted connection never comes back, fail the call. */
  const iceRestartConfirmTimerRef = useRef<number | null>(null);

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

  const clearDisconnectGraceTimer = useCallback(() => {
    if (disconnectGraceTimerRef.current !== null) {
      window.clearTimeout(disconnectGraceTimerRef.current);
      disconnectGraceTimerRef.current = null;
    }
  }, []);

  const clearIceRestartConfirmTimer = useCallback(() => {
    if (iceRestartConfirmTimerRef.current !== null) {
      window.clearTimeout(iceRestartConfirmTimerRef.current);
      iceRestartConfirmTimerRef.current = null;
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
    // Speaker state is per-call: reset it and drop the element registry so
    // a later call never inherits a stale sink or an autoplay prompt.
    speakerModeRef.current = 'off';
    setSpeakerModeState('off');
    speakerSupportRef.current = EMPTY_OUTPUT_SUPPORT;
    setSpeakerSupportState(EMPTY_OUTPUT_SUPPORT);
    loudspeakerSinkRef.current = null;
    remoteMediaRef.current = null;
    setAutoplayBlocked(false);
    setCanSwitchCamera(true);
    clearDisconnectGraceTimer();
    clearIceRestartConfirmTimer();
  }, [clearDisconnectGraceTimer, clearIceRestartConfirmTimer]);

  const resetToIdle = useCallback(() => {
    stopCallAudio(); // never leave a ringtone/ringback playing in background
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
      stopCallAudio(); // accept / reject / cancel / missed / end all end audio here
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
    // Defensive: ensure iceServers is always an iterable array
    const servers = iceServersRef.current;
    const normalizedServers = Array.isArray(servers) ? servers : FALLBACK_ICE_SERVERS;
    const pc = new RTCPeerConnection({
      iceServers: normalizedServers,
    });
    return pc;
  }, []);

  // -------------------------------------------------------------------------
  // WebRTC reliability.
  //
  // A call can hit a transient network blip (`disconnected`) or a hard ICE
  // failure (`failed`). The strategy is deliberately glare-free:
  //   1. `disconnected` gets a 5s grace period — most blips recover alone.
  //   2. One ICE-restart attempt per call. Only the CALLER produces offers
  //      (the server's relay enforces that direction), so the caller runs the
  //      restart itself, while the receiver asks for it via the
  //      participant-validated `call:ice-restart-request` relay.
  //   3. If the connection does not come back within 8s, the call is ended
  //      with a clear message instead of hanging forever.
  // -------------------------------------------------------------------------
  const DISCONNECT_GRACE_MS = 5000;
  const ICE_RESTART_CONFIRM_MS = 8000;

  const performIceRestart = useCallback(async () => {
    const pc = pcRef.current;
    const id = callIdRef.current;
    if (!pc || !id || iceRestartAttemptedRef.current) return false;
    if (!ACTIVE_STATUSES.includes(statusRef.current)) return false;
    iceRestartAttemptedRef.current = true;
    try {
      let offer: RTCSessionDescriptionInit;
      if (typeof pc.restartIce === 'function') {
        pc.restartIce();
        offer = await pc.createOffer();
      } else {
        offer = await pc.createOffer({ iceRestart: true });
      }
      await pc.setLocalDescription(offer);
      if (callIdRef.current === id && pcRef.current === pc) {
        socket.emit('call:offer', { callId: id, sdp: offer });
      }
      clearIceRestartConfirmTimer();
      iceRestartConfirmTimerRef.current = window.setTimeout(() => {
        iceRestartConfirmTimerRef.current = null;
        // The restart never recovered the media path: fail loudly.
        if (
          callIdRef.current === id &&
          pcRef.current === pc &&
          ACTIVE_STATUSES.includes(statusRef.current)
        ) {
          socket.emit('call:end', { callId: id });
          finishCall('failed', {
            error: 'The connection was lost and could not be restored. Please try calling again.',
          });
        }
      }, ICE_RESTART_CONFIRM_MS);
      return true;
    } catch (caught) {
      console.warn('ICE restart failed:', caught);
      iceRestartAttemptedRef.current = false;
      return false;
    }
  }, [clearIceRestartConfirmTimer, finishCall]);

  const handleConnectionLost = useCallback(() => {
    if (!ACTIVE_STATUSES.includes(statusRef.current)) return;
    const pc = pcRef.current;
    const id = callIdRef.current;
    if (!pc || !id) return;

    if (iceRestartAttemptedRef.current) {
      // Already had our one shot: end the call cleanly on both sides.
      socket.emit('call:end', { callId: id });
      finishCall('failed', {
        error: 'The connection was lost and could not be restored. Please try calling again.',
      });
      return;
    }

    if (isCallerRef.current) {
      void performIceRestart();
      return;
    }

    // Receiver: ask the caller (the only side allowed to send an offer) to
    // restart ICE. The server validates participation before relaying.
    iceRestartAttemptedRef.current = true;
    socket.emit('call:ice-restart-request', { callId: id });
  }, [finishCall, performIceRestart]);


  // The real ICE config is fetched per call and stored here before the peer
  // connection is created (initiateCall / acceptCall both await it first).
  const iceServersRef = useRef<RTCIceServer[]>(FALLBACK_ICE_SERVERS);

  const buildPeerConnection = useCallback(() => {
    // One restart attempt per call, starting fresh with each new peer
    // connection (buildPeerConnection runs exactly once per call).
    iceRestartAttemptedRef.current = false;
    clearDisconnectGraceTimer();
    clearIceRestartConfirmTimer();

    // Defensive: ensure iceServers is always an iterable array
    const servers = iceServersRef.current;
    const normalizedServers = Array.isArray(servers) ? servers : FALLBACK_ICE_SERVERS;

    const pc = new RTCPeerConnection({ iceServers: normalizedServers });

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
        clearDisconnectGraceTimer();
        clearIceRestartConfirmTimer(); // media path recovered
        if (statusRef.current === 'calling' || statusRef.current === 'connecting') {
          setStatus('connected');
        }
      } else if (pc.connectionState === 'disconnected') {
        // Transient by nature (Wi-Fi roam, phone lock). Give it a grace
        // period before treating it as a failure.
        if (
          disconnectGraceTimerRef.current === null &&
          ACTIVE_STATUSES.includes(statusRef.current)
        ) {
          disconnectGraceTimerRef.current = window.setTimeout(() => {
            disconnectGraceTimerRef.current = null;
            handleConnectionLost();
          }, DISCONNECT_GRACE_MS);
        }
      } else if (pc.connectionState === 'failed') {
        clearDisconnectGraceTimer();
        handleConnectionLost();
      }
    };

    pcRef.current = pc;
    return pc;
  }, [clearDisconnectGraceTimer, clearIceRestartConfirmTimer, handleConnectionLost, setStatus]);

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
      callerRole?: string | null;
      callType?: string;
    }) => {
      if (!payload?.callId || !payload.callerId) return;
      const current = statusRef.current;
      // Already in a call (any state but a finished one): never hijack it.
      if (current !== 'idle' && !TERMINAL_STATUSES.includes(current)) return;
      if (current !== 'idle') resetToIdle(); // clear leftovers from the previous call

      isCallerRef.current = false;
      setCallId(payload.callId);
      setCallType(payload.callType === 'video' ? 'video' : 'voice');
      setPeer({
        id: payload.callerId,
        name: payload.callerName || 'A teammate',
        photo: payload.callerPhoto || null,
        role: payload.callerRole || null,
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
      payload: { callId?: string; status?: string },
      fallback: Exclude<CallStatus, 'idle'>,
    ) => {
      if (!payload?.callId || payload.callId !== callIdRef.current) return;
      // The server is authoritative: prefer the status it recorded (e.g.
      // `cancelled` for a caller-initiated hang-up during ringing).
      const serverStatus = payload.status;
      const terminal: Exclude<CallStatus, 'idle'> =
        serverStatus && (TERMINAL_STATUSES as string[]).includes(serverStatus)
          ? (serverStatus as Exclude<CallStatus, 'idle'>)
          : fallback;
      const current = statusRef.current;
      if (current === 'ringing') {
        // The peer cancelled / timed out, or another tab handled it: close
        // the incoming popup without leaving a stale overlay behind.
        resetToIdle();
        return;
      }
      if (!ACTIVE_STATUSES.includes(current)) return; // already finished here
      finishCall(terminal);
    };

    const handleMissed = (payload: { callId?: string; status?: string }) =>
      handleRemoteTerminal(payload, 'missed');
    const handleReject = (payload: { callId?: string; status?: string }) =>
      handleRemoteTerminal(payload, 'rejected');
    const handleEnd = (payload: { callId?: string; status?: string }) =>
      handleRemoteTerminal(payload, 'ended');

    const handleError = (payload: { code?: string; message?: string }) => {
      const current = statusRef.current;
      if (!ACTIVE_STATUSES.includes(current)) return;
      // Multi-tab accept race: another tab of this user answered (or the call
      // already finished) first. Dismiss our ring quietly instead of showing
      // a bogus "Call failed" overlay for something the user did not do.
      if (
        current === 'ringing' &&
        (payload?.code === 'call_not_active' || payload?.code === 'invalid_call')
      ) {
        resetToIdle();
        return;
      }
      const message = payload?.message || 'The call could not be completed.';
      const busy = payload?.code === 'caller_busy' || payload?.code === 'receiver_busy';
      finishCall(busy ? 'busy' : 'failed', { error: message });
    };

    // The receiver lost the media path and asks us (the caller) to restart
    // ICE. Only the caller ever produces offers, so this direction is the one
    // the server relays. Events for calls this tab does not own are ignored.
    const handleIceRestartRequest = (payload: { callId?: string; from?: string }) => {
      if (!payload?.callId || payload.callId !== callIdRef.current) return;
      if (!isCallerRef.current || !ACTIVE_STATUSES.includes(statusRef.current)) return;
      void performIceRestart();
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
    socket.on('call:ice-restart-request', handleIceRestartRequest);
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
      socket.off('call:ice-restart-request', handleIceRestartRequest);
      socket.off('call:probe:result', handleProbeResult);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect', handleConnect);
    };
  }, [
    applyRemoteOffer,
    buildPeerConnection,
    finishCall,
    flushRemoteCandidates,
    performIceRestart,
    resetToIdle,
    setCallId,
    setCallType,
    setPeer,
    setStatus,
    startDurationTimer,
  ]);

  // -------------------------------------------------------------------------
  // Ringtone / ringback follow the call state.
  //
  // This is the single choke point that guarantees silence: whatever path the
  // state took here (accept, reject, cancel, missed, busy, error, end,
  // disconnect, unmount), the next run of this effect — or its cleanup —
  // stops the audio. Nothing else in the app can start or keep a tone alive.
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (status === 'ringing') startRingtone();
    else if (status === 'calling') startRingback();
    else stopCallAudio();
    return () => stopCallAudio();
  }, [status]);

  // -------------------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------------------

  const initiateCall = useCallback(
    async (
      receiverId: string,
      type: CallType,
      peerInfo: { name?: string; photo?: string | null; role?: string | null } = {},
    ) => {
      if (statusRef.current !== 'idle' || !receiverId) return;
      isCallerRef.current = true;
      setCallType(type);
      setPeer({
        id: receiverId,
        name: peerInfo.name || 'Your teammate',
        photo: peerInfo.photo || null,
        role: peerInfo.role ?? null,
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
    isCallerRef.current = false;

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

  /**
   * Speaker control: routes the REMOTE audio to a different OUTPUT device
   * with HTMLMediaElement.setSinkId() (Section 15). This is a LOCAL,
   * per-participant preference — it never emits a socket event (the peer's
   * speaker is untouched) and never touches the local microphone tracks.
   *
   *  'off' = the device's default / normal call output (the desktop
   *          default too, where remote audio just plays on the speakers);
   *  'on'  = the loudspeaker-class sink picked at probe time.
   *
   * The UI updates immediately; if the browser/OS refuses the route we
   * revert to OFF and mark the capability unsupported instead of showing a
   * fake ON state.
   */
  const toggleSpeaker = useCallback(() => {
    if (!speakerSupportRef.current.canSwitch) return; // control is disabled
    const next: SpeakerMode = speakerModeRef.current === 'on' ? 'off' : 'on';
    speakerModeRef.current = next;
    setSpeakerModeState(next); // immediate visual feedback (req. E)

    const element = remoteMediaRef.current;
    if (!element) return;

    if (next === 'off') {
      // '' restores the user agent's default audio output.
      void applySink(element, '');
      return;
    }

    const sink = loudspeakerSinkRef.current;
    if (!sink) {
      speakerModeRef.current = 'off';
      setSpeakerModeState('off');
      return;
    }
    void applySink(element, sink).then((result) => {
      if (result !== 'ok' && speakerModeRef.current === 'on') {
        speakerModeRef.current = 'off';
        setSpeakerModeState('off');
        const degraded: OutputSupport = { ...speakerSupportRef.current, canSwitch: false };
        speakerSupportRef.current = degraded;
        setSpeakerSupportState(degraded);
      }
    });
  }, []);

  /**
   * ActiveCall hands us the live remote media element so the current
   * speaker mode can be (re)applied whenever it mounts or remounts
   * (voice <-> video, stream swap). Local only — no socket involved.
   */
  const registerRemoteMedia = useCallback((element: HTMLMediaElement | null) => {
    remoteMediaRef.current = element;
    if (!element) return;
    if (speakerModeRef.current === 'on' && speakerSupportRef.current.canSwitch) {
      const sink = loudspeakerSinkRef.current;
      if (sink) void applySink(element, sink);
    }
  }, []);

  const handleAutoplayBlocked = useCallback(() => setAutoplayBlocked(true), []);
  const handleAutoplayResumed = useCallback(() => setAutoplayBlocked(false), []);

  /**
   * Flip to the other camera where the device supports it, then hand the new
   * track to the live RTCPeerConnection via sender.replaceTrack() so the peer
   * sees the switch without renegotiation. No-ops cleanly when there is no
   * second camera (typical on desktops), which is what "where supported"
   * means in practice.
   */
  const switchCamera = useCallback(async () => {
    const pc = pcRef.current;
    const stream = localStreamRef.current;
    if (!pc || !stream) return;
    const currentTrack = stream.getVideoTracks()[0];
    if (!currentTrack || currentTrack.readyState !== 'live') return;

    const currentFacing = (currentTrack.getSettings().facingMode as string) || 'user';
    const nextFacing = currentFacing === 'user' ? 'environment' : 'user';

    let nextStream: MediaStream | null = null;
    try {
      nextStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: nextFacing } },
        audio: false,
      });
      const nextTrack = nextStream.getVideoTracks()[0];
      if (!nextTrack) throw new Error('no video track');

      // Same physical device came back: there is nothing to switch to.
      const currentId = currentTrack.getSettings().deviceId;
      const nextId = nextTrack.getSettings().deviceId;
      if (currentId && nextId && currentId === nextId) {
        nextTrack.stop();
        setCanSwitchCamera(false);
        return;
      }

      const sender = pc.getSenders().find((item) => item.track?.kind === 'video');
      if (!sender) {
        nextTrack.stop();
        return;
      }

      await sender.replaceTrack(nextTrack);
      stream.removeTrack(currentTrack);
      stream.addTrack(nextTrack);
      currentTrack.stop();
      setLocalStreamState(new MediaStream(stream.getTracks()));
      setCanSwitchCamera(true);
    } catch {
      // No second camera / permission for the other one: stay where we are
      // and hide the control instead of failing the call.
      setCanSwitchCamera(false);
    } finally {
      if (nextStream) {
        // The preview now uses the track we swapped in; stop any leftover.
        nextStream.getTracks().forEach((track) => {
          if (track.readyState === 'live' && !stream.getTracks().includes(track)) track.stop();
        });
      }
    }
  }, []);

  // The active-call overlay is on screen for every status except idle and
  // ringing (TERMINAL_STATUSES + calling/connecting/connected).
  const showActive = status !== 'idle' && status !== 'ringing';

  // Probe audio-output capability while the active-call UI is visible, and
  // again whenever devices change (headphones plugged in mid-call, etc.).
  useEffect(() => {
    if (!showActive) return;
    let cancelled = false;
    const probe = async () => {
      const support = await probeOutputSupport();
      if (cancelled) return;
      speakerSupportRef.current = support;
      loudspeakerSinkRef.current = support.canSwitch ? pickLoudspeakerSink(support.outputs) : null;
      setSpeakerSupportState(support);
    };
    void probe();
    const media: MediaDevices | undefined = navigator.mediaDevices;
    const onDeviceChange = () => {
      void probe();
    };
    if (media && typeof media.addEventListener === 'function') {
      media.addEventListener('devicechange', onDeviceChange);
    }
    return () => {
      cancelled = true;
      if (media && typeof media.removeEventListener === 'function') {
        media.removeEventListener('devicechange', onDeviceChange);
      }
    };
  }, [showActive]);

  // Release everything if the provider unmounts (logout / route teardown).
  useEffect(
    () => () => {
      stopCallAudio();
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
      speakerMode,
      speakerSupport,
      deviceClass,
      autoplayBlocked,
      canSwitchCamera,
      initiateCall,
      acceptCall,
      rejectCall,
      endCall,
      closeCall: resetToIdle,
      toggleAudio,
      toggleVideo,
      toggleSpeaker,
      registerRemoteMedia,
      onAutoplayBlocked: handleAutoplayBlocked,
      onAutoplayResumed: handleAutoplayResumed,
      switchCamera,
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
      speakerMode,
      speakerSupport,
      deviceClass,
      autoplayBlocked,
      canSwitchCamera,
      initiateCall,
      acceptCall,
      rejectCall,
      endCall,
      resetToIdle,
      toggleAudio,
      toggleVideo,
      toggleSpeaker,
      registerRemoteMedia,
      handleAutoplayBlocked,
      handleAutoplayResumed,
      switchCamera,
    ],
  );

  const showIncoming = status === 'ringing' && peer !== null;

  return (
    <CallContext.Provider value={value}>
      {children}
      {showIncoming && peer && (
        <IncomingCall
          isOpen
          callType={callType}
          callerName={peer.name}
          callerPhoto={peer.photo}
          callerRole={peer.role ?? null}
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
          peerRole={peer?.role ?? null}
          duration={duration}
          error={error}
          connectionState={connectionState}
          isMuted={isMuted}
          isVideoOff={isVideoOff}
          speakerMode={speakerMode}
          speakerCanSwitch={speakerSupport.canSwitch}
          deviceClass={deviceClass}
          autoplayBlocked={autoplayBlocked}
          canSwitchCamera={canSwitchCamera}
          localStream={localStream}
          remoteStream={remoteStream}
          onToggleAudio={toggleAudio}
          onToggleVideo={toggleVideo}
          onToggleSpeaker={toggleSpeaker}
          onRegisterRemoteMedia={registerRemoteMedia}
          onAutoplayBlocked={handleAutoplayBlocked}
          onAutoplayResumed={handleAutoplayResumed}
          onSwitchCamera={switchCamera}
          onEndCall={endCall}
          onClose={resetToIdle}
        />
      )}
    </CallContext.Provider>
  );
};

export default CallProvider;
