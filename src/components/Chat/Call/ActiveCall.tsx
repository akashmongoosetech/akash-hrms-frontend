import React, { useEffect, useRef, useCallback } from 'react';
import {
  Mic,
  MicOff,
  Video as VideoIcon,
  VideoOff,
  Phone,
  Volume1,
  Volume2,
  SwitchCamera,
} from 'lucide-react';
import { PresenceIndicator } from '../../ui/presence-indicator';
import { Avatar, AvatarFallback, AvatarImage } from '../../ui/avatar';
import type { DeviceClass } from './audioOutput';

export interface ActiveCallProps {
  isOpen: boolean;
  callType: 'voice' | 'video';
  status:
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
  peerName: string;
  peerPhoto: string | null;
  /** Peer's account role, shown as the user-type badge. */
  peerRole?: string | null;
  duration: number | null;
  error: string | null;
  /** Live RTCPeerConnection state, shown while connecting/connected. */
  connectionState?: RTCPeerConnectionState | null;
  isMuted: boolean;
  isVideoOff: boolean;
  /** Local output mode: 'on' = loudspeaker selected, 'off' = default. */
  speakerMode: 'on' | 'off';
  /** True only when output switching is meaningful and supported here. */
  speakerCanSwitch: boolean;
  /** Detected device class (desktop/laptop/phone/tablet). */
  deviceClass: DeviceClass;
  /** The browser blocked remote playback — show the "Enable sound" unlock. */
  autoplayBlocked: boolean;
  /** False once we know the device has no second camera. */
  canSwitchCamera?: boolean;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  onToggleSpeaker: () => void;
  /** Registers the live remote media element for output routing. */
  onRegisterRemoteMedia: (el: HTMLMediaElement | null) => void;
  /** Called when el.play() rejects under an autoplay policy. */
  onAutoplayBlocked: () => void;
  /** Called when el.play() succeeds (often after a user gesture). */
  onAutoplayResumed: () => void;
  onSwitchCamera: () => void;
  onEndCall: () => void;
  onClose: () => void;
}

const formatDuration = (seconds: number | null) => {
  if (seconds == null) return '00:00';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

export const ActiveCall: React.FC<ActiveCallProps> = ({
  isOpen,
  callType,
  status,
  peerName,
  peerPhoto,
  peerRole,
  duration,
  error,
  connectionState,
  isMuted,
  isVideoOff,
  speakerMode,
  speakerCanSwitch,
  deviceClass,
  autoplayBlocked,
  canSwitchCamera,
  localStream,
  remoteStream,
  onToggleAudio,
  onToggleVideo,
  onToggleSpeaker,
  onRegisterRemoteMedia,
  onAutoplayBlocked,
  onAutoplayResumed,
  onSwitchCamera,
  onEndCall,
  onClose,
}) => {
  // Hooks must run unconditionally, so the isOpen guard lives below them.
  const videoElRef = useRef<HTMLVideoElement>(null);
  const localElRef = useRef<HTMLVideoElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  // Callback refs: the local preview is conditionally rendered (only while a
  // live video track exists), so a plain effect keyed on `localStream` could
  // mount the element after the effect already ran and leave srcObject empty.
  //
  // Autoplay: every attach runs an explicit play() so a policy rejection is
  // caught and surfaced ("Enable sound" unlock) instead of leaving the peer
  // silently muted (Section 15 req. D).
  const tryPlay = useCallback(
    (el: HTMLMediaElement | null) => {
      if (!el) return;
      let pending: Promise<void> | undefined;
      try {
        pending = el.play();
      } catch {
        onAutoplayBlocked();
        return;
      }
      if (pending && typeof pending.then === 'function') {
        pending.then(() => onAutoplayResumed()).catch(() => onAutoplayBlocked());
      }
    },
    [onAutoplayBlocked, onAutoplayResumed],
  );

  const attachRemote = useCallback(
    (el: HTMLVideoElement | null) => {
      videoElRef.current = el;
      if (el) {
        el.srcObject = remoteStream ?? null;
        onRegisterRemoteMedia(el);
        tryPlay(el);
      } else {
        onRegisterRemoteMedia(null);
      }
    },
    [remoteStream, onRegisterRemoteMedia, tryPlay],
  );

  // Voice calls have no <video> element, so the remote audio track needs its
  // own element — otherwise the peer is muted for the whole call.
  const attachRemoteAudio = useCallback(
    (el: HTMLAudioElement | null) => {
      audioElRef.current = el;
      if (el) {
        el.srcObject = remoteStream ?? null;
        onRegisterRemoteMedia(el);
        tryPlay(el);
      } else {
        onRegisterRemoteMedia(null);
      }
    },
    [remoteStream, onRegisterRemoteMedia, tryPlay],
  );

  const attachLocal = useCallback(
    (el: HTMLVideoElement | null) => {
      localElRef.current = el;
      if (el) el.srcObject = localStream ?? null;
    },
    [localStream],
  );

  // Gesture unlock for a browser-blocked remote stream.
  const handleEnableSound = useCallback(() => {
    [audioElRef.current, videoElRef.current].forEach((el) => {
      if (!el) return;
      try {
        const pending = el.play();
        if (pending && typeof pending.then === 'function') {
          pending.then(() => onAutoplayResumed()).catch(() => undefined);
        }
      } catch {
        // keep the unlock prompt visible until a play() actually succeeds
      }
    });
  }, [onAutoplayResumed]);

  useEffect(() => {
    return () => {
      if (videoElRef.current) videoElRef.current.srcObject = null;
      if (localElRef.current) localElRef.current.srcObject = null;
      if (audioElRef.current) audioElRef.current.srcObject = null;
      onRegisterRemoteMedia(null);
    };
  }, [onRegisterRemoteMedia]);

  if (!isOpen) return null;

  const statusLabel = {
    calling: 'Calling',
    ringing: 'Ringing',
    connecting: 'Connecting…',
    connected: 'Connected',
    ended: 'Call ended',
    cancelled: 'Call cancelled',
    missed: 'Missed',
    rejected: 'Rejected',
    busy: 'Busy',
    failed: 'Call failed',
  }[status] || 'Call';

  const isTerminal = ['ended', 'cancelled', 'missed', 'rejected', 'busy', 'failed'].includes(
    status,
  );
  const showVideo = callType === 'video' && status === 'connected';

  // Only paint the self-view when the camera is actually producing a track;
  // otherwise a black box sits over the remote video.
  const localVideoTrack =
    localStream?.getVideoTracks().find((track) => track.readyState === 'live') ?? null;
  const showLocalPreview = callType === 'video' && !!localVideoTrack && !isTerminal;

  // Meaningful connection detail while negotiating (e.g. "Connecting… (checking)").
  const connectionLabel =
    status === 'connecting' || status === 'connected'
      ? `${statusLabel}${connectionState ? ` (${connectionState})` : ''}`
      : statusLabel;

  // Speaker control visibility (Section 15 req. E, "no fake switching"):
  // mobile/tablet always shows the button (disabled when the browser has no
  // output-routing API); desktop/laptop shows it ONLY when switching is
  // meaningful (setSinkId + >= 2 physical outputs). 'unknown' behaves like
  // mobile so the control is never silently missing.
  const isMobileLike =
    deviceClass === 'phone' || deviceClass === 'tablet' || deviceClass === 'unknown';
  const showSpeakerControl = isMobileLike || speakerCanSwitch;
  const speakerState: 'on' | 'off' | 'unsupported' = speakerCanSwitch
    ? speakerMode
    : 'unsupported';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      onClick={onClose}
      data-testid="active-call-overlay"
      data-call-status={status}
      data-device-class={deviceClass}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        {error && (
          <div className="mb-4 rounded-lg bg-red-50 border border-red-100 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}
        <header className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Avatar className="h-11 w-11 shrink-0 border border-slate-200">
              {peerPhoto ? (
                <AvatarImage src={peerPhoto} alt={peerName} />
              ) : (
                <AvatarFallback className="bg-gradient-to-br from-blue-500 to-indigo-500 text-sm font-semibold text-white">
                  {peerName
                    .split(' ')
                    .map((part) => part[0])
                    .filter(Boolean)
                    .slice(0, 2)
                    .join('')
                    .toUpperCase() || '?'}
                </AvatarFallback>
              )}
            </Avatar>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1">
                {callType === 'video' ? 'Video Call' : 'Voice Call'}
              </p>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-semibold text-slate-900" data-testid="active-peer-name">
                  {peerName}
                </h3>
                {peerRole && (
                  <span
                    className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-blue-600"
                    data-testid="active-peer-role"
                  >
                    {peerRole}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-1">
                <PresenceIndicator status="online" size="sm" showLabel={false} />
                <span className="text-xs text-slate-500" data-testid="call-status-label">
                  {connectionLabel}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-end gap-2">
            <span
              data-testid="call-duration"
              className="text-xs font-mono text-slate-400"
            >
              {formatDuration(duration)}
            </span>
          </div>
        </header>

        <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 mb-6">
          {callType === 'voice' && remoteStream && (
            <audio ref={attachRemoteAudio} autoPlay data-testid="remote-audio" />
          )}
          {showVideo && remoteStream ? (
            <video
              ref={attachRemote}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
              data-testid="remote-video"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-slate-200">
              <div className="flex flex-col items-center gap-2 text-slate-400">
                {callType === 'video' ? <VideoIcon className="h-8 w-8" /> : <Phone className="h-8 w-8" />}
                <span className="text-sm">{status === 'connected' ? 'No video stream' : statusLabel}</span>
              </div>
            </div>
          )}
          {showLocalPreview && (
            <video
              ref={attachLocal}
              autoPlay
              playsInline
              muted
              className="absolute right-3 bottom-3 w-24 h-24 rounded-lg border border-white/50 bg-black object-cover"
            />
          )}
          {autoplayBlocked && !isTerminal && remoteStream && (
            <button
              type="button"
              onClick={handleEnableSound}
              data-testid="enable-sound"
              className="absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-full bg-slate-900/85 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-900"
            >
              Enable sound
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onToggleAudio}
              aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${
                isMuted
                  ? 'bg-red-50 text-red-600 hover:bg-red-100'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
            {callType === 'video' && (
              <button
                type="button"
                onClick={onToggleVideo}
                aria-label={isVideoOff ? 'Enable camera' : 'Disable camera'}
                data-testid="toggle-video"
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${
                  isVideoOff
                    ? 'bg-red-50 text-red-600 hover:bg-red-100'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {isVideoOff ? <VideoOff className="h-5 w-5" /> : <VideoIcon className="h-5 w-5" />}
              </button>
            )}
            {showSpeakerControl && (
              <button
                type="button"
                onClick={onToggleSpeaker}
                disabled={!speakerCanSwitch}
                aria-label={
                  speakerState === 'unsupported'
                    ? 'Speaker switching unavailable'
                    : speakerMode === 'on'
                      ? 'Turn speaker off'
                      : 'Turn speaker on'
                }
                title={
                  speakerState === 'unsupported'
                    ? "Speaker switching isn't supported by this browser"
                    : undefined
                }
                data-testid="toggle-speaker"
                data-speaker-state={speakerState}
                data-speaker-mode={speakerMode}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${
                  speakerState === 'unsupported'
                    ? 'cursor-not-allowed bg-slate-100 text-slate-400 opacity-60'
                    : speakerMode === 'on'
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {speakerMode === 'on' && speakerCanSwitch ? (
                  <Volume2 className="h-5 w-5" />
                ) : (
                  <Volume1 className="h-5 w-5" />
                )}
              </button>
            )}
            {callType === 'video' && canSwitchCamera && (
              <button
                type="button"
                onClick={onSwitchCamera}
                aria-label="Switch camera"
                data-testid="switch-camera"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200"
              >
                <SwitchCamera className="h-5 w-5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onEndCall}
            aria-label="End call"
            data-testid="end-call"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-600 text-white transition hover:bg-red-700 shadow-lg shadow-red-200"
          >
            <Phone className="h-5 w-5" />
          </button>
        </div>

        {isTerminal && (
          <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-500">
            <span>{statusLabel}</span>
            <button
              type="button"
              onClick={onClose}
              className="underline decoration-slate-400 hover:text-slate-700"
            >
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
