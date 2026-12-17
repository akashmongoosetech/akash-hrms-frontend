import { useState, useRef, useCallback, useEffect } from 'react';

export interface ScreenShareState {
  stream: MediaStream | null;
  isSharing: boolean;
  isLoading: boolean;
  error: string | null;
  supportsScreenShare: boolean;
}

export interface UseScreenShareOptions {
  onStopped?: () => void;
}

export function useScreenShare(options: UseScreenShareOptions = {}) {
  const { onStopped } = options;
  const [state, setState] = useState<ScreenShareState>({
    stream: null,
    isSharing: false,
    isLoading: false,
    error: null,
    supportsScreenShare:
      typeof navigator !== 'undefined' &&
      !!navigator.mediaDevices &&
      !!navigator.mediaDevices.getDisplayMedia,
  });

  const streamRef = useRef<MediaStream | null>(null);

  const cleanup = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setState((prev) => ({ ...prev, stream: null, isSharing: false, error: null }));
  }, []);

  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  const startScreenShare = useCallback(async () => {
    if (!state.supportsScreenShare) {
      setState((prev) => ({
        ...prev,
        error: 'Screen sharing is not supported in this browser',
      }));
      return null;
    }

    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: 'monitor',
        },
        audio: false,
      });

      streamRef.current = stream;

      // Handle browser-ended screen sharing (user clicks "Stop sharing")
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        setState((prev) => ({ ...prev, isSharing: false, stream: null, error: null }));
        streamRef.current = null;
        onStopped?.();
      });

      setState({
        stream,
        isSharing: true,
        isLoading: false,
        error: null,
        supportsScreenShare: state.supportsScreenShare,
      });

      return stream;
    } catch (err: any) {
      let errorMessage = 'Failed to start screen sharing';
      if (err.name === 'NotAllowedError') {
        errorMessage = 'Screen sharing permission was denied.';
      } else if (err.name === 'NotFoundError') {
        errorMessage = 'No screen or window available to share.';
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
  }, [state.supportsScreenShare]);

  const stopScreenShare = useCallback(() => {
    cleanup();
  }, [cleanup]);

  return {
    ...state,
    startScreenShare,
    stopScreenShare,
    cleanup,
    streamRef,
  };
}

export default useScreenShare;
