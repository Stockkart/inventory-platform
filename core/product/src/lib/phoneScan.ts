/** The camera sees one barcode in many frames; the same code within this time counts once (R2.4). */
export const SAME_CODE_WINDOW_MS = 1_500;

/**
 * Lets a code through unless it is the one let through last, less than `windowMs` ago. Each
 * frame that still sees it extends the wait, so holding the phone over one product adds it once.
 */
export function createScanGate(windowMs = SAME_CODE_WINDOW_MS) {
  let lastCode: string | null = null;
  let lastSeenAt = Number.NEGATIVE_INFINITY;
  return (code: string, now: number): boolean => {
    const repeat = code === lastCode && now - lastSeenAt < windowMs;
    lastSeenAt = now;
    lastCode = code;
    return !repeat;
  };
}

/** The pairing secret from the QR link (`/m/scan#p=<secret>`); null when the page was opened without one. */
export function pairSecretFromHash(hash: string): string | null {
  const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  const secret = params.get('p')?.trim();
  return secret ? secret : null;
}

/** Digits only, at most six: what the code field keeps of what was typed or pasted. */
export function cleanPairCode(typed: string): string {
  return typed.replace(/\D/g, '').slice(0, 6);
}

/** This phone's session, kept so a reload stays connected. */
export interface StoredDevice {
  token: string;
  shopName: string | null;
}

export const PHONE_DEVICE_STORAGE_KEY = 'sk-phone-scanner-device';

export function readDevice(): StoredDevice | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PHONE_DEVICE_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<StoredDevice>) : null;
    return parsed && typeof parsed.token === 'string'
      ? { token: parsed.token, shopName: parsed.shopName ?? null }
      : null;
  } catch {
    return null;
  }
}

export function writeDevice(device: StoredDevice | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (device) window.localStorage.setItem(PHONE_DEVICE_STORAGE_KEY, JSON.stringify(device));
    else window.localStorage.removeItem(PHONE_DEVICE_STORAGE_KEY);
  } catch {
    // private mode: the phone stays connected until the page reloads
  }
}

/** A short beep and a buzz after a scan; quietly does nothing where the phone does not allow it. */
export function scanFeedback(found: boolean, audio: { current: AudioContext | null }): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(found ? 60 : [60, 60, 60]);
    }
    const Ctor =
      typeof window !== 'undefined'
        ? window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (!Ctor) return;
    audio.current ??= new Ctor();
    const ctx = audio.current;
    if (ctx.state === 'suspended') void ctx.resume();
    const tone = ctx.createOscillator();
    const gain = ctx.createGain();
    tone.frequency.value = found ? 1_200 : 300;
    gain.gain.value = 0.15;
    tone.connect(gain).connect(ctx.destination);
    tone.start();
    tone.stop(ctx.currentTime + (found ? 0.12 : 0.3));
  } catch {
    // no sound
  }
}
