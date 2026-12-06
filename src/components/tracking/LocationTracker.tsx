import { useCallback, useEffect, useState } from 'react';
import liveTrackingService, {
  type LiveTrackingState,
  type PermissionState,
  type TrackedPosition,
} from '../../services/liveTrackingService';

/**
 * Thin compatibility wrapper around the app-scoped `liveTrackingService`.
 *
 * Historical versions of this hook owned their own `watchPosition` call, which
 * produced one GPS watcher per mounted page (and a second, competing one on
 * `/my-tracking`). There is now exactly ONE watcher in the application; this
 * hook only exposes its state and start/stop helpers so existing components
 * keep working unchanged.
 */
export const useLocationTracker = (
  isTracking: boolean,
  _updateInterval: number = 15000
) => {
  const [state, setState] = useState<LiveTrackingState>(() => liveTrackingService.getState());

  useEffect(() => liveTrackingService.subscribe(setState), []);

  const startTracking = useCallback(async () => {
    await liveTrackingService.start('login', 'manual');
  }, []);

  const stopTracking = useCallback(async () => {
    await liveTrackingService.stop('login', 'manual');
    // A manual stop is a full pause: also close attendance so the GPS watcher
    // is released instead of running for a session nobody is watching.
    if (liveTrackingService.getState().attendanceActive) {
      await liveTrackingService.stop('attendance', 'manual');
    }
  }, []);

  const refreshLocation = useCallback(async (): Promise<TrackedPosition | null> => {
    // The shared watcher already keeps the position fresh; return the latest.
    return liveTrackingService.getState().position;
  }, []);

  return {
    currentPosition: state.position as TrackedPosition | null,
    isTracking: isTracking || state.watching,
    error: state.error,
    permissionStatus: state.permission as PermissionState,
    startTracking,
    stopTracking,
    refreshLocation,
    // Extra state for components that want the richer model.
    loginActive: state.loginActive,
    attendanceActive: state.attendanceActive,
    queued: state.queued,
    online: state.online,
  };
};

export default useLocationTracker;
