import type { CaptainChoices, CaptainPerson } from '../types/tableOrders';

/** As the API allows (`CafeQrCashierService.MAX_CAPTAIN`). */
export const CAPTAIN_MAX = 60;

/** One line of the captain picker; `kind` is null for a name typed earlier that is on no list. */
export interface CaptainEntry {
  name: string;
  kind: CaptainPerson['kind'] | null;
}

export interface CaptainList {
  /** The shop's recent captains that match the search, newest first. */
  recent: CaptainEntry[];
  /** Everyone else that matches, by name. */
  everyone: CaptainEntry[];
  /** The typed name, when it is new: offered as "Use …". Null when blank, too long or already listed. */
  typed: string | null;
}

const key = (name: string) => name.trim().toLocaleLowerCase();

/**
 * The picker's lines for what is typed (cafe-dine-in-ux I6): recent names first, then the
 * employees and logins, one line per name whatever the case, each matched anywhere in the name.
 */
export function captainList(choices: CaptainChoices | undefined, search: string): CaptainList {
  const people = choices?.people ?? [];
  const typed = search.trim();
  const wanted = key(typed);
  const matches = (name: string) => !wanted || key(name).includes(wanted);
  const byKey = new Map(people.map((p) => [key(p.name), p]));
  const seen = new Set<string>();
  const recent: CaptainEntry[] = [];
  for (const name of choices?.recent ?? []) {
    const k = key(name);
    if (!k || seen.has(k) || !matches(name)) continue;
    seen.add(k);
    const person = byKey.get(k);
    recent.push({ name: person?.name ?? name.trim(), kind: person?.kind ?? null });
  }
  const everyone = people
    .filter((p) => matches(p.name) && !seen.has(key(p.name)))
    .map((p) => ({ name: p.name, kind: p.kind }));
  const listed = byKey.has(wanted) || recent.some((e) => key(e.name) === wanted);
  return {
    recent,
    everyone,
    typed: typed && typed.length <= CAPTAIN_MAX && !listed ? typed : null,
  };
}

/** "Employee" / "Login" beside a name; nothing for a typed one. */
export function captainKindText(kind: CaptainEntry['kind']): string {
  return kind === 'EMPLOYEE' ? 'Employee' : kind === 'LOGIN' ? 'Login' : '';
}

/** The card's and the panel header's line (I5). */
export function captainLineText(captainName: string | null | undefined): string {
  const name = captainName?.trim();
  return name ? `Captain: ${name}` : 'Pick captain';
}
