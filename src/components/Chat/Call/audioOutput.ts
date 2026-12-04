/**
 * Smart speaker / audio-output helpers (Section 15).
 *
 * Everything here is LOCAL to the device: this module never imports the
 * socket and never emits anything. Speaker/output routing is a
 * per-participant preference and must never propagate to the peer.
 *
 * What actually works (verified against MDN browser-compat-data):
 *   - `HTMLMediaElement.setSinkId()` — Chrome/Edge 49+/17+, Firefox 116+,
 *     Safari 18.4+ (macOS and iOS). NOT available on ANY Android browser:
 *     that is an OS-level limitation (crbug 41276355, bug 1473346), so on
 *     Android the speaker control is shown disabled with an honest hint.
 *   - `MediaDevices.selectAudioOutput()` ships only in Firefox 116+, so on
 *     Chrome/Safari selecting a non-default device can throw
 *     `NotAllowedError`; callers treat that as "unsupported" instead of
 *     failing the call.
 *   - `setSinkId()` requires a secure context (HTTPS or localhost).
 *   - `enumerateDevices()` only exposes audiooutput devices once media
 *     permission is granted (the call already requests it).
 *
 * The `muted`/`volume` properties only scale an element — they NEVER change
 * physical routing — so this module never uses them to fake a speaker
 * switch. When routing genuinely cannot be changed we report
 * `canSwitch: false` and the UI shows a disabled control.
 */

export type DeviceClass = 'desktop' | 'laptop' | 'phone' | 'tablet' | 'unknown';

export interface OutputDeviceInfo {
  deviceId: string;
  label: string;
  isDefault: boolean;
}

export interface OutputSupport {
  /** setSinkId() exists and we are in a secure context. */
  sinkIdSupported: boolean;
  outputs: OutputDeviceInfo[];
  /** Distinct physical (non-alias) output devices found. */
  physicalCount: number;
  /** True only when switching can meaningfully change the route. */
  canSwitch: boolean;
}

export const EMPTY_OUTPUT_SUPPORT: OutputSupport = {
  sinkIdSupported: false,
  outputs: [],
  physicalCount: 0,
  canSwitch: false,
};

export type SinkApplyResult = 'ok' | 'default' | 'unsupported' | 'denied' | 'error';

interface SinkCapableElement {
  setSinkId?: (sinkId: string) => Promise<void>;
}

interface SinkCapablePrototype {
  setSinkId?: (sinkId: string) => Promise<void>;
}

interface UserAgentDataLike {
  platform?: string;
  mobile?: boolean;
}

/** Chrome's alias sinks — not physical devices, so they never count. */
const ALIAS_SINK_IDS = new Set(['default', 'communications']);

/** Outputs that are clearly NOT a loudspeaker. */
const ROUTE_EXCLUDE = /headphone|headset|earphone|earbuds|airpod|bluetooth|wireless|aux|hdmi/i;

/** Outputs that look like the device's loudspeaker. */
const ROUTE_PREFER = /speaker|loud|hands-?free|built-?in|internal|monitor/i;

export interface DeviceHints {
  /** navigator.userAgentData.platform (reflects the REAL OS). */
  platform?: string | null;
  /** navigator.userAgentData.mobile. */
  mobile?: string | boolean | null;
  userAgent?: string | null;
  maxTouchPoints?: number | null;
  coarsePointer?: boolean | null;
  viewportWidth?: number | null;
}

/**
 * Best-effort device classification. Deliberately NOT user-agent-only:
 * prefers User-Agent-CH platform/mobile (when present), then viewport width,
 * pointer granularity and touch-point counts, with the UA string only as a
 * final fallback. Desktop vs laptop is honestly indistinguishable in a
 * browser — a touch-capable non-mobile machine is the closest signal.
 */
export const classifyDevice = (hints: DeviceHints): DeviceClass => {
  const ua = (hints.userAgent ?? '').toLowerCase();
  const platform = (hints.platform ?? '').toLowerCase();
  const touchPoints = hints.maxTouchPoints ?? 0;
  const coarse = hints.coarsePointer === true;
  const width = hints.viewportWidth ?? 0;
  const wide = width >= 768;

  const android = platform.includes('android') || ua.includes('android');
  const ios =
    platform.includes('ios') ||
    platform === 'iphone' ||
    platform === 'ipad' ||
    /\biphone\b|\bipod\b|\bipad\b/.test(ua);
  const mobileFlag = hints.mobile === true || hints.mobile === 'true';

  // Mobile family: tablets are the wide ones (or carry an iPad UA).
  if (android || ios || mobileFlag) {
    if (/\bipad\b|tablet|playbook|silk\b/.test(ua)) return 'tablet';
    return wide ? 'tablet' : 'phone';
  }

  // iPadOS 13+ masquerades as macOS in the UA but reports many touch points
  // with a coarse pointer and a tablet-sized viewport.
  if (touchPoints >= 5 && coarse && (width === 0 || width < 1024)) return 'tablet';

  const desktopPlatform =
    platform.includes('windows') ||
    platform.includes('mac') ||
    platform.includes('linux') ||
    platform.includes('chromeos') ||
    platform === 'cros';
  const desktopUa = /windows nt|macintosh|x11; linux|cros/.test(ua);
  if (desktopPlatform || desktopUa || mobileFlag === false) {
    return touchPoints > 0 ? 'laptop' : 'desktop';
  }

  return 'unknown';
};

/** Detect the device class and mirror it onto <body data-device-class>. */
export const detectDeviceClass = (): DeviceClass => {
  const uaData = (navigator as Navigator & { userAgentData?: UserAgentDataLike }).userAgentData;
  const deviceClass = classifyDevice({
    platform: uaData?.platform ?? null,
    mobile: uaData?.mobile ?? null,
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    coarsePointer:
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)').matches
        : null,
    viewportWidth: typeof window !== 'undefined' ? window.innerWidth : null,
  });
  try {
    // Test/diagnostic hook (same idea as the ringtone dataset hook).
    if (typeof document !== 'undefined' && document.body) {
      document.body.dataset.deviceClass = deviceClass;
    }
  } catch {
    // body not ready yet — the overlay still carries data-device-class
  }
  return deviceClass;
};

/**
 * Probe what output routing this browser can actually do.
 * `canSwitch` requires setSinkId AND at least two physical outputs — a
 * single-speaker machine has nothing to switch to, and showing a toggle
 * there would be fake speaker switching.
 */
export const probeOutputSupport = async (): Promise<OutputSupport> => {
  const secure = typeof window !== 'undefined' ? window.isSecureContext !== false : false;
  const proto = HTMLMediaElement.prototype as unknown as SinkCapablePrototype;
  const sinkIdSupported = secure && typeof proto.setSinkId === 'function';

  let outputs: OutputDeviceInfo[] = [];
  try {
    const media = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    const devices =
      media && typeof media.enumerateDevices === 'function' ? await media.enumerateDevices() : [];
    outputs = devices
      .filter((device) => device.kind === 'audiooutput')
      .map((device) => ({
        deviceId: device.deviceId,
        label: device.label,
        isDefault: device.deviceId === 'default',
      }));
  } catch {
    outputs = [];
  }

  const physicalIds = new Set(
    outputs
      .filter((output) => output.deviceId && !ALIAS_SINK_IDS.has(output.deviceId))
      .map((output) => output.deviceId),
  );
  const physicalCount = physicalIds.size;

  return {
    sinkIdSupported,
    outputs,
    physicalCount,
    canSwitch: sinkIdSupported && physicalCount >= 2,
  };
};

/**
 * Pick the sink that best represents "loudspeaker ON": skip headphones and
 * the default/communications aliases, prefer speaker-labelled devices.
 * Returns null when there is no plausible loudspeaker device.
 */
export const pickLoudspeakerSink = (outputs: OutputDeviceInfo[]): string | null => {
  const physical = outputs.filter(
    (output) => output.deviceId && !ALIAS_SINK_IDS.has(output.deviceId),
  );
  if (physical.length === 0) return null;
  const nonExcluded = physical.filter((output) => !ROUTE_EXCLUDE.test(output.label));
  const pool = nonExcluded.length > 0 ? nonExcluded : physical;
  const preferred = pool.find((output) => ROUTE_PREFER.test(output.label));
  return (preferred ?? pool[0]).deviceId;
};

/**
 * Route an element to `sinkId` ('' = the device default / normal call
 * output). Never throws — routing failures are classified so the caller can
 * degrade honestly instead of showing a fake ON state. Microphone input is
 * untouched: this only ever addresses the playback element.
 */
export const applySink = async (
  element: HTMLMediaElement | null,
  sinkId: string,
): Promise<SinkApplyResult> => {
  if (!element) return 'unsupported';
  const sinkFn = (element as HTMLMediaElement & SinkCapableElement).setSinkId;
  if (typeof sinkFn !== 'function') return 'unsupported';
  try {
    await sinkFn.call(element, sinkId);
    return sinkId === '' || sinkId === 'default' ? 'default' : 'ok';
  } catch (error) {
    const name = (error as DOMException | undefined)?.name;
    if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
    if (name === 'NotFoundError' || name === 'NotSupportedError') return 'unsupported';
    return 'error';
  }
};

/**
 * Explicit play() so an autoplay-policy rejection is caught and surfaced
 * (the UI then offers a real-gesture "Enable sound" unlock) instead of
 * leaving the peer silently muted.
 */
export const tryPlayMedia = async (element: HTMLMediaElement | null): Promise<boolean> => {
  if (!element) return false;
  try {
    await element.play();
    return true;
  } catch {
    return false;
  }
};
