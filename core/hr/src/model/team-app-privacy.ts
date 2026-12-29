/**
 * Public privacy policy of the Stockkart Team app (`/privacy/team-app`, the URL given to Google
 * Play). It reuses the phone, per-punch and retention lists in `attendance-app-privacy.ts`; the
 * lists here cover the rest of the app (account, permissions, sharing). Update them, and
 * TEAM_APP_LAST_UPDATED, whenever what the app or the server keeps changes.
 */

/** Public path of the policy (plugins/registry public routes). */
export const TEAM_APP_PRIVACY_PATH = '/privacy/team-app';

/** Shown as "Last updated" at the top of the policy. */
export const TEAM_APP_LAST_UPDATED = '29 December 2026';

/** Where privacy questions and account deletion requests go. */
export const TEAM_APP_CONTACT_EMAIL = 'myntrackofficial@gmail.com';

/** What the server keeps about the worker's account. */
export const TEAM_APP_ACCOUNT_ITEMS: readonly string[] = [
  'Your name, e-mail address and phone number, to sign you in and so your shop knows who you are',
  'Your password, stored only as a one-way hash; with Google sign-in, no password at all',
  'A profile photo, only if you add one; you can remove it at any time',
  'Which shop you asked to join and whether the shop accepted',
  'The phone model and app version recorded when a phone is paired',
];

/** What the app and the server never collect. */
export const TEAM_APP_NEVER_ITEMS: readonly string[] = [
  'Your fingerprint, your face or any measurement of them: the phone only tells the server that its own check passed',
  'Your exact location or a location history: only the distance from the shop at the moment of a check-in or check-out, and, with Away alerts on, when you leave or come back to the shop area while checked in',
  'Your contacts, messages, files or photos other than the one you choose as your profile photo',
  'Advertising identifiers; the app shows no ads and has no third-party trackers',
];

/** The phone permissions the app asks for, and why. */
export const TEAM_APP_PERMISSIONS: readonly string[] = [
  'Location, while you use the app: to check you are at the shop when you check in or out',
  'Location “Allow all the time”, only if your shop turns on Away alerts and you agree: to tell your shop when you leave or come back to the shop area while you are checked in, even when the app is closed',
  'Camera: to scan the pairing QR code your shop shows you, and to take a profile photo if you want one',
  'Fingerprint or face: your phone’s own check before each check-in; nothing about it leaves the phone',
];

/** Who can see the worker's data. */
export const TEAM_APP_SHARING_ITEMS: readonly string[] = [
  'You: your own account and your recent check-ins and check-outs',
  'Your shop: the owner and the people the owner allows to see attendance, for that shop only',
  'StockKart staff, only to run and support the service',
  'Nobody else: we do not sell your data or share it for advertising. It is stored with our hosting providers, who keep it on our behalf',
];
