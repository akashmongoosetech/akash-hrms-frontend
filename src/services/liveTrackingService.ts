import toast from 'react-hot-toast';
import socket from '../utils/socket';
import {
  updateLocation,
  startTrackingSession,
  stopTrackingSession,
  reportLocationPermission,
  type TrackingSource,
} from '../utils/locationApi';

/**
 * Application-scoped live location tracker.
 *
 * Exactly ONE `navigator.geolocation.watchPosition` exists for the whole app
 * (this service). Layout mounts it for the logged-in session; attendance
 * punch-in/out and logout only flip which *sessions* are active. Components
 * subscribe for UI state — they never start their own watcher.
 *
 * Two independent conditions are supported:
 *  - `login`      — started after login, stopped on logout.
 *  - `attendance` — started on punch-in, stopped on punch-out.
 * Stopping one never stops the other.
 */

// ---------------------------------------------------------------------------
// Configuration (all overridable through .env — see .env.example)
// ---------------------------------------------------------------------------
const envNumber = (name: string, fallback: number, min = 0): number => {
  const raw = Number((import.meta as any).env?.[name]);
  if (!Number.isFinite(raw) || raw < min) return fallback;
  return raw;
};

const CONFIG = {
  /** watchPosition options. */
  enableHighAccuracy: true,
  positionTimeoutMs: 15000,
  /** Accept a cached fix at most this old (0 = always request a fresh fix). */
  maximumAgeMs: 5000,

  /** Minimum movement (metres) before a fix is sent... */
  minMovementMeters: envNumber('VITE_TRACKING_MIN_MOVEMENT_METERS', 20, 1),
  /** ...or this much time passed since the last send (heartbeat). */
  heartbeatMs: envNumber('VITE_TRACKING_HEARTBEAT_MS', 60000, 5000),
  /** Fixes with accuracy worse than this (metres) are not sent. */
  poorAccuracyMeters: envNumber('VITE_TRACKING_POOR_ACCURACY_METERS', 100, 1),
  /** Bounded offline queue: at most this many fixes are held while offline. */
  queueMax: Math.max(1, envNumber('VITE_TRACKING_QUEUE_MAX', 60, 1)),
  /** Delay before a failed send is retried (network backoff). */
  retryDelayMs: 2000,
  /**
   * Absolute floor between two HTTP send attempts, regardless of whether the
   * previous one succeeded. Without this a permanently rejected fix (expired
   * JWT → 401, 403, 409, 429) would be re-sent on EVERY geolocation callback
   * because the movement/heartbeat gates never advance on failure.
   * 5000 ms caps the client at 12 req/min — well under the server's
   * LOCATION_UPDATE_RATE_LIMIT_PER_MIN (60).
   */
  minSendIntervalMs: envNumber('VITE_TRACKING_MIN_SEND_INTERVAL_MS', 5000, 500),
};

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
export type PermissionState =
  | 'granted'
  | 'denied'
  | 'prompt'
  | 'unsupported'
  | 'unavailable'
  | 'unknown';

export interface TrackedPosition {
  latitude: number;
  longitude: number;
  accuracy: number;
  altitude: number | null;
  heading: number | null;
  speed: number | null;
  timestamp: string;
}

export interface LiveTrackingState {
  /** The GPS watcher is running (at least one session active). */
  watching: boolean;
  /** A `login` tracking session is active on the server. */
  loginActive: boolean;
  /** An `attendance` tracking session is active on the server. */
  attendanceActive: boolean;
  permission: PermissionState;
  position: TrackedPosition | null;
  lastSentAt: number | null;
  /** Fixes waiting to be flushed after reconnection. */
  queued: number;
  online: boolean;
  error: string | null;
}

type Listener = (state: LiveTrackingState) => void;

interface QueuedFix {
  latitude: number;
  longitude: number;
  accuracy: number;
  altitude: number | null;
  heading: number | null;
  speed: number | null;
  timestamp: string;
  trackingSource: TrackingSource;
}

const INITIAL_STATE: LiveTrackingState = {
  watching: false,
  loginActive: false,
  attendanceActive: false,
  permission: 'unknown',
  position: null,
  lastSentAt: null,
  queued: 0,
  online: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
  error: null,
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
/** Haversine distance in metres. */
const distanceMeters = (a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number => {
  const R = 6371e3;
  const φ1 = (a.latitude * Math.PI) / 180;
  const φ2 = (b.latitude * Math.PI) / 180;
  const Δφ = ((b.latitude - a.latitude) * Math.PI) / 180;
  const Δλ = ((b.longitude - a.longitude) * Math.PI) / 180;
  const h =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

const toPosition = (coords: GeolocationCoordinates): TrackedPosition => ({
  latitude: coords.latitude,
  longitude: coords.longitude,
  accuracy: typeof coords.accuracy === 'number' ? coords.accuracy : 0,
  altitude: typeof coords.altitude === 'number' ? coords.altitude : null,
  heading: typeof coords.heading === 'number' ? coords.heading : null,
  speed: typeof coords.speed === 'number' ? coords.speed : null,
  timestamp: new Date().toISOString(),
});

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
class LiveTrackingService {
  private state: LiveTrackingState = { ...INITIAL_STATE };
  private listeners = new Set<Listener>();

  private watchId: number | null = null;
  private queue: QueuedFix[] = [];
  private flushing = false;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private permissionWatcher: PermissionStatus | null = null;

  /** Last fix that was actually sent (for the movement rule). */
  private lastSentPosition: { latitude: number; longitude: number } | null = null;
  /** Epoch ms of the last HTTP send ATTEMPT (success or failure). */
  private lastAttemptAt = 0;
  /** True while a session start/stop API call is in flight (awaitable). */
  private pending: { login?: Promise<void>; attendance?: Promise<void> } = {};

  // -- subscription --------------------------------------------------------

  getState(): LiveTrackingState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private patch(partial: Partial<LiveTrackingState>) {
    let changed = false;
    for (const key of Object.keys(partial) as (keyof LiveTrackingState)[]) {
      if (this.state[key] !== partial[key]) {
        changed = true;
        break;
      }
    }
    if (!changed) return;
    this.state = { ...this.state, ...partial };
    this.listeners.forEach((listener) => {
      try {
        listener(this.state);
      } catch (err) {
        console.error('Live tracking listener failed:', err);
      }
    });
  }

  // -- permission ----------------------------------------------------------

  private async queryPermission(): Promise<PermissionState> {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      return 'unsupported';
    }
    try {
      const status = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
      this.permissionWatcher?.removeEventListener('change', this.onPermissionChange);
      this.permissionWatcher = status;
      status.addEventListener('change', this.onPermissionChange);
      return (status.state as PermissionState) || 'unknown';
    } catch {
      // Safari and older browsers: no Permissions API — ask lazily.
      return 'unknown';
    }
  }

  private onPermissionChange = () => {
    void this.queryPermission().then((state) => {
      this.patch({ permission: state });
      void this.reportPermission(state);
      if (state === 'denied' || state === 'unsupported') {
        // Permission was revoked mid-session: stop sending, tell the server.
        this.stopWatcher();
        this.patch({ error: 'Location permission denied.' });
      }
    });
  };

  private async reportPermission(state: PermissionState) {
    try {
      await reportLocationPermission(state);
    } catch {
      // Permission reporting is best-effort; it never blocks tracking.
    }
  }

  // -- watcher -------------------------------------------------------------

  private startWatcher() {
    if (this.watchId !== null) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.patch({ permission: 'unsupported', error: 'Geolocation is not supported by this browser.' });
      void this.reportPermission('unsupported');
      return;
    }

    this.watchId = navigator.geolocation.watchPosition(
      (pos) => this.handlePosition(pos),
      (err) => this.handlePositionError(err),
      {
        enableHighAccuracy: CONFIG.enableHighAccuracy,
        timeout: CONFIG.positionTimeoutMs,
        maximumAge: CONFIG.maximumAgeMs,
      },
    );

    this.patch({ watching: true, error: null });
  }

  private stopWatcher() {
    if (this.watchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(this.watchId);
    }
    this.watchId = null;
    this.lastSentPosition = null;
    this.patch({ watching: false, position: null });
  }

  private handlePositionError(err: GeolocationPositionError) {
    if (err.code === err.PERMISSION_DENIED) {
      this.patch({ permission: 'denied', error: 'Location permission denied. Tracking paused.' });
      void this.reportPermission('denied');
      this.stopWatcher();
      return;
    }
    if (err.code === err.POSITION_UNAVAILABLE) {
      this.patch({ permission: 'unavailable', error: 'Location services unavailable.' });
      void this.reportPermission('unavailable');
      return;
    }
    // TIMEOUT: transient (indoor GPS, sleeping device) — keep watching.
    this.patch({ error: 'Location temporarily unavailable. Retrying…' });
  }

  private handlePosition(pos: GeolocationPosition) {
    const position = toPosition(pos.coords);
    this.patch({ position, error: null });

    if (this.state.permission !== 'granted') {
      this.patch({ permission: 'granted' });
      void this.reportPermission('granted');
    }

    // Accuracy gate: never ship a fix we know is junk.
    if (position.accuracy > CONFIG.poorAccuracyMeters) {
      return;
    }

    // Send rule: moved far enough OR heartbeat due.
    const now = Date.now();
    const movedEnough =
      !this.lastSentPosition ||
      distanceMeters(this.lastSentPosition, position) >= CONFIG.minMovementMeters;
    const heartbeatDue =
      this.state.lastSentAt === null || now - this.state.lastSentAt >= CONFIG.heartbeatMs;

    // Hard floor on request rate. Applies even when the gates above say "send"
    // so a persistently rejected fix can never become a request hammer.
    if (now - this.lastAttemptAt < CONFIG.minSendIntervalMs) return;

    if (!movedEnough && !heartbeatDue) return;

    // A login fix is the default; attendance fixes are tagged by the caller
    // (attendance session active) so the server can validate them.
    const source: TrackingSource = this.state.attendanceActive ? 'attendance' : 'login';
    void this.sendFix({ ...position, trackingSource: source });
  }

  // -- sending + offline queue --------------------------------------------

  private async sendFix(fix: QueuedFix): Promise<void> {
    if (!this.state.online || typeof navigator !== 'undefined' && !navigator.onLine) {
      this.enqueue(fix);
      return;
    }

    this.lastAttemptAt = Date.now();
    try {
      await updateLocation({
        latitude: fix.latitude,
        longitude: fix.longitude,
        accuracy: fix.accuracy,
        altitude: fix.altitude,
        heading: fix.heading,
        speed: fix.speed,
        timestamp: fix.timestamp,
        trackingSource: fix.trackingSource,
      });
      this.lastSentPosition = { latitude: fix.latitude, longitude: fix.longitude };
      this.patch({ lastSentAt: Date.now(), error: null });
      // The server acknowledged this fix, so anything older in the queue is
      // safe to drop before flushing the rest (timestamp ordering).
      this.dropQueuedOlderThan(fix.timestamp);
      void this.flushQueue();
    } catch (err: any) {
      const status = err?.response?.status;
      // 4xx (validation, no attendance session, rate limited): do not retry —
      // only transient/network failures are queued for a later flush.
      if (status && status >= 400 && status < 500) {
        // A rejected attempt still counts as a send attempt: advance both
        // gates so the next fix is only tried after a heartbeat or a real
        // movement, never on the very next GPS callback. A permanent failure
        // (expired JWT → 401, 403, 429) must not turn into a request storm.
        this.lastSentPosition = { latitude: fix.latitude, longitude: fix.longitude };
        this.patch({ lastSentAt: Date.now() });

        if (status === 401) {
          this.patch({ error: 'Session expired — location updates are paused.' });
        } else if (status === 409) {
          // Attendance session vanished (e.g. auto punch-out). Fall back to
          // login tagging on the next fix instead of hammering the endpoint.
          this.patch({ attendanceActive: false });
        } else if (status === 429) {
          this.patch({ error: 'Location updates are being rate limited.' });
        }
        return;
      }
      this.enqueue(fix);
      this.scheduleFlush();
    }
  }

  private enqueue(fix: QueuedFix) {
    this.queue.push(fix);
    // Bounded: drop the OLDEST fixes first — newest position always wins.
    while (this.queue.length > CONFIG.queueMax) this.queue.shift();
    this.patch({ queued: this.queue.length, online: false });
  }

  /** Remove queued fixes older than `timestamp` (they would be rejected). */
  private dropQueuedOlderThan(timestamp: string) {
    const cutoff = new Date(timestamp).getTime();
    const before = this.queue.length;
    this.queue = this.queue.filter(
      (fix) => new Date(fix.timestamp).getTime() >= cutoff,
    );
    if (this.queue.length !== before) this.patch({ queued: this.queue.length });
  }

  private scheduleFlush() {
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      void this.flushQueue();
    }, CONFIG.retryDelayMs);
  }

  /** Send queued fixes oldest-first; stop at the first failure. */
  private async flushQueue(): Promise<void> {
    if (this.flushing || this.queue.length === 0) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    this.flushing = true;
    try {
      while (this.queue.length > 0) {
        // Pace the drain: a full queue must not burst-fire, or it would
        // exhaust the server's per-minute budget and 429 the live fixes too.
        if (Date.now() - this.lastAttemptAt < CONFIG.minSendIntervalMs) {
          this.scheduleFlush();
          break;
        }
        const fix = this.queue[0];
        this.lastAttemptAt = Date.now();
        try {
          await updateLocation({
            latitude: fix.latitude,
            longitude: fix.longitude,
            accuracy: fix.accuracy,
            altitude: fix.altitude,
            heading: fix.heading,
            speed: fix.speed,
            timestamp: fix.timestamp,
            trackingSource: fix.trackingSource,
          });
          this.queue.shift();
          this.patch({ queued: this.queue.length, online: true, lastSentAt: Date.now() });
          this.lastSentPosition = { latitude: fix.latitude, longitude: fix.longitude };
        } catch (err: any) {
          const status = err?.response?.status;
          if (status && status >= 400 && status < 500) {
            // Permanently rejected (stale ordering, no session, rate limited):
            // drop it so the queue can never wedge. A rejected item still
            // consumed its send attempt (lastAttemptAt above), so the next
            // one waits for the floor instead of firing immediately.
            this.queue.shift();
            this.patch({ queued: this.queue.length });
            continue;
          }
          this.scheduleFlush();
          break;
        }
      }
    } finally {
      this.flushing = false;
      if (this.queue.length > 0) this.scheduleFlush();
      else this.patch({ online: typeof navigator === 'undefined' ? true : navigator.onLine });
    }
  }

  // -- network listeners ---------------------------------------------------

  private onOnline = () => {
    this.patch({ online: true });
    void this.flushQueue();
  };

  private onOffline = () => {
    this.patch({ online: false });
  };

  private networkListenersBound = false;

  private bindNetworkListeners() {
    if (this.networkListenersBound) return;
    this.networkListenersBound = true;
    window.addEventListener('online', this.onOnline);
    window.addEventListener('offline', this.onOffline);
  }

  private unbindNetworkListeners() {
    if (!this.networkListenersBound) return;
    this.networkListenersBound = false;
    window.removeEventListener('online', this.onOnline);
    window.removeEventListener('offline', this.onOffline);
  }

  // -- session lifecycle ---------------------------------------------------

  /**
   * Start (or keep) tracking. Idempotent: called on login mount and on
   * punch-in. Starts the GPS watcher when the first session activates.
   */
  async start(source: TrackingSource, reason?: string): Promise<void> {
    if (this.pending[source]) return;
    const run = this.doStart(source, reason);
    this.pending[source] = run;
    try {
      await run;
    } finally {
      if (this.pending[source] === run) delete this.pending[source];
    }
  }

  private async doStart(source: TrackingSource, reason?: string): Promise<void> {
    try {
      const permission = await this.queryPermission();
      this.patch({ permission });
      if (permission === 'denied' || permission === 'unsupported') {
        this.patch({
          error:
            permission === 'denied'
              ? 'Location permission denied. Please enable location access in your browser settings.'
              : 'Geolocation is not supported by this browser.',
        });
        await this.reportPermission(permission);
        return;
      }

      await startTrackingSession(source, reason);

      this.patch({
        [source === 'login' ? 'loginActive' : 'attendanceActive']: true,
      } as Partial<LiveTrackingState>);

      this.bindNetworkListeners();
      this.startWatcher();

      // Announce on the socket for legacy listeners; the canonical state is
      // the session stored server-side.
      socket.emit('tracking:start', { source, reason: reason || 'start' });
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 409) {
        // No active attendance record — attendance tracking simply does not
        // start (login tracking is unaffected).
        if (source === 'attendance') {
          this.patch({ attendanceActive: false });
          return;
        }
      }
      console.error(`Failed to start ${source} tracking:`, err);
      this.patch({ error: `Could not start ${source} tracking.` });
    }
  }

  /**
   * Stop one tracking condition. The GPS watcher keeps running while the
   * OTHER condition is still active (login survives punch-out, attendance
   * survives nothing — logout stops both).
   *
   * Any in-flight `start` for the same condition is awaited first so a logout
   * racing a punch-in can never leave an orphaned session open.
   */
  async stop(source: TrackingSource, reason?: string): Promise<void> {
    const inflight = this.pending[source];
    if (inflight) await inflight.catch(() => undefined);

    try {
      await stopTrackingSession(source, reason);
    } catch (err) {
      // Idempotent endpoint: a failure here must not block logout.
      console.error(`Failed to stop ${source} tracking:`, err);
    }

    const otherActive = source === 'login' ? this.state.attendanceActive : this.state.loginActive;
    this.patch({
      [source === 'login' ? 'loginActive' : 'attendanceActive']: false,
    } as Partial<LiveTrackingState>);

    socket.emit('tracking:stop', { source, reason: reason || 'stop' });

    if (!otherActive) {
      this.stopWatcher();
      this.unbindNetworkListeners();
    }
  }

  /** Stop both conditions (logout / session expiry). */
  async stopAll(reason: string): Promise<void> {
    // Wait for any start still in flight, THEN close everything — otherwise a
    // late `start` could re-open a session after logout.
    await Promise.allSettled(Object.values(this.pending));

    const hadSession = this.state.loginActive || this.state.attendanceActive;
    if (hadSession || this.watchId !== null) {
      await Promise.allSettled([
        this.stop('attendance', reason),
        this.stop('login', reason),
      ]);
    }

    // Belt and braces: even if the server calls failed, never keep the GPS
    // running after an explicit logout.
    this.stopWatcher();
    this.unbindNetworkListeners();
    this.patch({ loginActive: false, attendanceActive: false, queued: 0, online: true });
    this.queue = [];
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
  }

  /**
   * Re-sync from the server after a page refresh: the browser lost its
   * in-memory session flags but the server may still have them open.
   */
  async syncFromServer(status: {
    login?: { active?: boolean };
    attendance?: { active?: boolean };
  }): Promise<void> {
    const loginActive = !!status?.login?.active;
    const attendanceActive = !!status?.attendance?.active;

    this.patch({ loginActive, attendanceActive });

    if (loginActive || attendanceActive) {
      this.bindNetworkListeners();
      this.startWatcher();
      const permission = await this.queryPermission();
      this.patch({ permission });
      if (permission === 'granted') void this.reportPermission('granted');
    } else {
      this.stopWatcher();
      this.unbindNetworkListeners();
    }
  }

  /** Test/utility hook: drop all runtime state. */
  reset() {
    this.stopWatcher();
    this.unbindNetworkListeners();
    this.queue = [];
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    this.permissionWatcher?.removeEventListener('change', this.onPermissionChange);
    this.permissionWatcher = null;
    this.lastSentPosition = null;
    this.lastAttemptAt = 0;
    this.state = { ...INITIAL_STATE };
    this.listeners.forEach((listener) => listener(this.state));
  }
}

/** App-scoped singleton — the only GPS watcher in the application. */
export const liveTrackingService = new LiveTrackingService();

// Surface the most common failures once (permission, hard failures) instead of
// spamming a toast on every retry.
let lastAnnouncedError: string | null = null;
liveTrackingService.subscribe((state) => {
  if (state.error && state.error !== lastAnnouncedError) {
    lastAnnouncedError = state.error;
    if (state.error.includes('denied')) toast.error(state.error);
    else if (!state.error.includes('Retrying')) toast.error(state.error);
  }
  if (!state.error) lastAnnouncedError = null;
});

export default liveTrackingService;
