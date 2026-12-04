/**
 * Singleton ringtone / ringback audio manager for the call module.
 *
 * Design notes:
 *   - No audio assets: both tones are synthesized with WebAudio, so there is
 *     nothing to download, nothing that can 404, and start/stop are exact.
 *   - Single instance by construction: one AudioContext, one pair of
 *     oscillators and one gate timer exist for the whole app. Starting the
 *     same pattern twice is a no-op (`desired` does not change), so two
 *     simultaneous ringtone instances are impossible.
 *   - Autoplay policy: browsers may start the AudioContext suspended until a
 *     user gesture. We resume on the first pointer/key event and re-run the
 *     gate, so audio begins as soon as the browser allows it instead of
 *     staying silent forever.
 *   - Test hook: `document.body.dataset.ringtone` mirrors the desired state
 *     (`''` when idle, `'ringing'` / `'ringback'` while sounding) and
 *     `document.body.dataset.ringtoneCtx` mirrors the AudioContext state, so
 *     end-to-end tests can assert both the state machine and that audio is
 *     actually unblocked.
 *
 * The caller (CallContext) is responsible for invoking these on every status
 * transition; this module never decides on its own when to ring.
 */

export type RingState = 'idle' | 'ringing' | 'ringback';

/** Peak level of the synthesized tone — audible but never harsh. */
const PEAK_GAIN = 0.1;

/** Cadence of each pattern, in milliseconds (on, then off, repeating). */
const PATTERNS: Record<'ringing' | 'ringback', { on: number; off: number }> = {
  // Incoming call: classic dual-frequency ring, 1.0s on / 1.4s off.
  ringing: { on: 1000, off: 1400 },
  // Outgoing ringback: single tone, 0.5s on / 1.5s off.
  ringback: { on: 500, off: 1500 },
};

const GATE_TICK_MS = 100;

let desired: RingState = 'idle';
let startedAt = 0;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let lowTone: GainNode | null = null; // 440 Hz leg (ringing only)
let highTone: GainNode | null = null; // 480 Hz leg
let gateTimer: number | null = null;
let unlockBound = false;

const syncDataset = () => {
  if (typeof document === 'undefined' || !document.body) return;
  document.body.dataset.ringtone = desired === 'idle' ? '' : desired;
  document.body.dataset.ringtoneCtx = ctx ? ctx.state : 'none';
};

const unlock = () => {
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }
  syncDataset();
};

const bindUnlock = () => {
  if (unlockBound || typeof document === 'undefined') return;
  unlockBound = true;
  document.addEventListener('pointerdown', unlock, { capture: true });
  document.addEventListener('keydown', unlock, { capture: true });
  document.addEventListener('touchstart', unlock, { capture: true, passive: true });
};

const unbindUnlock = () => {
  if (!unlockBound || typeof document === 'undefined') return;
  unlockBound = false;
  document.removeEventListener('pointerdown', unlock, { capture: true });
  document.removeEventListener('keydown', unlock, { capture: true });
  document.removeEventListener('touchstart', unlock, { capture: true });
};

/** Open (or reuse) the AudioContext and its oscillator graph. */
const ensureAudio = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    if (!ctx) {
      const Ctor: typeof AudioContext | undefined =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return false;

      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);

      lowTone = ctx.createGain();
      lowTone.gain.value = 1;
      lowTone.connect(master);

      highTone = ctx.createGain();
      highTone.gain.value = 1;
      highTone.connect(master);

      const low = ctx.createOscillator();
      low.type = 'sine';
      low.frequency.value = 440;
      low.connect(lowTone);
      low.start();

      const high = ctx.createOscillator();
      high.type = 'sine';
      high.frequency.value = 480;
      high.connect(highTone);
      high.start();

      ctx.addEventListener('statechange', () => {
        if (ctx && ctx.state === 'running') unbindUnlock();
        syncDataset();
      });
    }

    if (ctx.state === 'suspended') {
      bindUnlock();
      void ctx.resume().catch(() => undefined);
    }
    syncDataset();
    return true;
  } catch {
    // WebAudio unavailable (very old browser / locked-down webview): degrade
    // to silent ringing — the popup and all state transitions still work.
    ctx = null;
    master = null;
    lowTone = null;
    highTone = null;
    return false;
  }
};

/** Open/close the master gate according to the active pattern's cadence. */
const tick = () => {
  if (!ctx || !master) return;
  if (desired === 'idle') {
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    return;
  }
  const pattern = PATTERNS[desired as 'ringing' | 'ringback'];
  const cycle = pattern.on + pattern.off;
  const phase = (Date.now() - startedAt) % cycle;
  const target = phase < pattern.on ? PEAK_GAIN : 0;
  master.gain.setTargetAtTime(target, ctx.currentTime, 0.015);
};

const startTone = (next: Exclude<RingState, 'idle'>) => {
  const changed = desired !== next;
  desired = next;
  if (changed) startedAt = Date.now();

  ensureAudio();

  if (next === 'ringback' && lowTone) {
    // Ringback is a single tone: silence the 440 Hz leg.
    lowTone.gain.value = 0;
    highTone && (highTone.gain.value = 1);
  } else if (next === 'ringing') {
    lowTone && (lowTone.gain.value = 1);
    highTone && (highTone.gain.value = 1);
  }

  if (gateTimer === null) {
    gateTimer = window.setInterval(tick, GATE_TICK_MS);
    tick();
  }
  syncDataset();
};

/** Begin (or continue) the incoming-call ringtone. Safe to call repeatedly. */
export const startRingtone = (): void => {
  startTone('ringing');
};

/** Begin (or continue) the outgoing ringback tone. Safe to call repeatedly. */
export const startRingback = (): void => {
  startTone('ringback');
};

/**
 * Silence everything. Called on EVERY status transition away from
 * ringing/calling and on provider unmount, so a tone can never keep playing
 * in the background after a call is accepted, rejected, cancelled or ended.
 */
export const stopCallAudio = (): void => {
  desired = 'idle';
  if (gateTimer !== null) {
    window.clearInterval(gateTimer);
    gateTimer = null;
  }
  if (ctx && master) {
    try {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    } catch {
      // context may already be closed
    }
  }
  syncDataset();
};

/** Current desired state — for diagnostics/tests. */
export const getRingState = (): RingState => desired;
