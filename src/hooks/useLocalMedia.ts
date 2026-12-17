import { useState, useRef, useCallback, useEffect } from 'react';

export interface MediaConstraints {
  audio?: boolean | MediaTrackConstraints;
  video?: boolean | MediaTrackConstraints;
}

export interface LocalMediaState {
  stream: MediaStream | null;
  isLoading: boolean;
  error: string | null;
  audioTrack: MediaStreamTrack | null;
  videoTrack: MediaStreamTrack | null;
  isAudioEnabled: boolean;
  isVideoEnabled: boolean;
}

const DEFAULT_CONSTRAINTS: MediaConstraints = {
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
  video: {
    width: 640,
    height: 360,
    frameRate: 15,
  },
};

export function useLocalMedia() {
  const [state, setState] = useState<LocalMediaState>({
    stream: null,
    isLoading: false,
    error: null,
    audioTrack: null,
    videoTrack: null,
    isAudioEnabled: false,
    isVideoEnabled: false,
  });

  const streamRef = useRef<MediaStream | null>(null);

  const cleanup = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setState((prev) => ({
      ...prev,
      stream: null,
      audioTrack: null,
      videoTrack: null,
      isAudioEnabled: false,
      isVideoEnabled: false,
    }));
  }, []);

  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  const startMedia = useCallback(
    async (constraints: MediaConstraints = DEFAULT_CONSTRAINTS) => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setState((prev) => ({
          ...prev,
          error: 'getUserMedia is not supported in this browser',
        }));
        return null;
      }

      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      // Stop any existing stream first
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;

        const audioTrack = stream.getAudioTracks()[0] || null;
        const videoTrack = stream.getVideoTracks()[0] || null;

        setState({
          stream,
          isLoading: false,
          error: null,
          audioTrack,
          videoTrack,
          isAudioEnabled: audioTrack ? audioTrack.enabled : false,
          isVideoEnabled: videoTrack ? videoTrack.enabled : false,
        });

        return stream;
      } catch (err: any) {
        let errorMessage = 'Failed to access camera/microphone';
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          errorMessage = 'Camera/microphone access was denied. Please allow permissions and try again.';
        } else if (err.name === 'NotFoundError') {
          errorMessage = 'No camera or microphone found on this device.';
        } else if (err.name === 'NotReadableError') {
          errorMessage = 'Camera/microphone is already in use by another application.';
        } else if (err.message) {
          errorMessage = err.message;
        }

        setState((prev) => ({
          ...prev,
          isLoading: false,
          error: errorMessage,
        }));
        return null;
      }
    },
    []
  );

  const toggleAudio = useCallback(async (enabled: boolean) => {
    if (state.audioTrack) {
      state.audioTrack.enabled = enabled;
      setState((prev) => ({ ...prev, isAudioEnabled: enabled }));
    } else if (enabled) {
      // If we're enabling but have no track, try to start media with audio
      await startMedia({ audio: DEFAULT_CONSTRAINTS.audio, video: state.isVideoEnabled });
    }
  }, [state.audioTrack, state.isVideoEnabled, startMedia]);

  const toggleVideo = useCallback(async (enabled: boolean) => {
    if (state.videoTrack) {
      state.videoTrack.enabled = enabled;
      setState((prev) => ({ ...prev, isVideoEnabled: enabled }));
    } else if (enabled) {
      // If we're enabling but have no track, try to start media with video
      await startMedia({ audio: state.isAudioEnabled, video: DEFAULT_CONSTRAINTS.video });
    }
  }, [state.videoTrack, state.isAudioEnabled, startMedia]);

  const switchDevice = useCallback(
    async (deviceId: string, kind: 'audio' | 'video') => {
      if (!streamRef.current) return null;

      const currentConstraints: MediaConstraints = {
        audio: kind === 'audio' ? { deviceId: { exact: deviceId } } : state.isAudioEnabled,
        video: kind === 'video' ? { deviceId: { exact: deviceId } } : state.isVideoEnabled,
      };

      return await startMedia(currentConstraints);
    },
    [state.isAudioEnabled, state.isVideoEnabled, startMedia]
  );

  return {
    ...state,
    startMedia,
    toggleAudio,
    toggleVideo,
    switchDevice,
    cleanup,
    streamRef,
  };
}

export default useLocalMedia;
