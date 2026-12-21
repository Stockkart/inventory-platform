/** What the guest's phone remembers: who they are, and the secret of their table session. */
const PROFILE_KEY = 'stockkart.cafe.guest';
const secretKey = (qrToken: string) => `stockkart.cafe.session.${qrToken}`;

export interface GuestProfile {
  name: string;
  phone: string;
}

function store(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    // Private mode or blocked storage: the page works, it just forgets next time.
    return null;
  }
}

export function readGuestProfile(): GuestProfile {
  try {
    const parsed = JSON.parse(store()?.getItem(PROFILE_KEY) ?? '{}') as Partial<GuestProfile>;
    return { name: parsed.name ?? '', phone: parsed.phone ?? '' };
  } catch {
    return { name: '', phone: '' };
  }
}

export function saveGuestProfile(profile: GuestProfile): void {
  store()?.setItem(PROFILE_KEY, JSON.stringify(profile));
}

export function readSessionSecret(qrToken: string): string | null {
  return store()?.getItem(secretKey(qrToken)) ?? null;
}

export function saveSessionSecret(qrToken: string, secret: string): void {
  store()?.setItem(secretKey(qrToken), secret);
}

export function clearSessionSecret(qrToken: string): void {
  store()?.removeItem(secretKey(qrToken));
}
