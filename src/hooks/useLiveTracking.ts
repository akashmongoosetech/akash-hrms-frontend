import { useEffect, useState } from 'react';
import liveTrackingService, {
  type LiveTrackingState,
  type PermissionState,
  type TrackedPosition,
} from '../services/liveTrackingService';

/**
 * Subscribe to the app-scoped live tracking service.
 *
 * This is a thin wrapper: it never starts its own GPS watcher — Layout owns
 * the single watcher. Use `start` / `stop` from the punch flow or logout to
 * toggle the login / attendance sessions.
 */
const useLiveTracking = (): LiveTrackingState & {
  permission: PermissionState;
  position: TrackedPosition | null;
} => {
  const [state, setState] = useState<LiveTrackingState>(() => liveTrackingService.getState());

  useEffect(() => liveTrackingService.subscribe(setState), []);

  return state;
};

export default useLiveTracking;
