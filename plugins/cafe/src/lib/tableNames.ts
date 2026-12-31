/** Longest a table name may be, as the API allows. */
export const TABLE_NAME_MAX = 40;

/**
 * The next free number for names like "T1", "T2": one above the highest such name with this
 * prefix (case ignored), else 1.
 */
export function nextTableNumber(names: string[], prefix: string): number {
  const p = prefix.trim().toLocaleLowerCase();
  let high = 0;
  for (const name of names) {
    const n = name.trim().toLocaleLowerCase();
    if (!n.startsWith(p)) continue;
    const rest = n.slice(p.length).trim();
    if (/^\d+$/.test(rest)) high = Math.max(high, Number(rest));
  }
  return high + 1;
}

/** The most tables one "Add tables" press makes. */
export const MAX_TABLES_AT_ONCE = 50;

/**
 * "T" from 13 to 15 → ["T13", "T14", "T15"]; a prefix ending in a letter joins the number
 * directly, one ending in a word gets a space ("Table 13"). Empty when the range is not usable.
 */
export function tableRange(prefix: string, from: number, to: number): string[] {
  const p = prefix.trim();
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from) return [];
  if (to - from + 1 > MAX_TABLES_AT_ONCE) return [];
  const joiner = p.length > 1 && /[a-z]$/i.test(p) ? ' ' : '';
  const out: string[] = [];
  for (let n = from; n <= to; n += 1) out.push(`${p}${joiner}${n}`.slice(0, TABLE_NAME_MAX));
  return out;
}

/** Names in the range that a table already has (case ignored). */
export function takenNames(range: string[], existing: string[]): string[] {
  const have = new Set(existing.map((n) => n.trim().toLocaleLowerCase()));
  return range.filter((n) => have.has(n.toLocaleLowerCase()));
}
