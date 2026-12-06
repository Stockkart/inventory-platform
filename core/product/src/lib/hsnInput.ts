/**
 * What an HSN box keeps of what was typed or pasted: digits only, at most 8. The API accepts a
 * code of 4, 6 or 8 digits and says so when it is short; this only stops dots, spaces and letters
 * (e.g. "3004.90") from reaching it.
 */
export function hsnInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 8);
}
