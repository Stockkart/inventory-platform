import type { CaptainChoices, CaptainPerson } from '../types/tableOrders';

/** As the API allows (`CafeQrCashierService.MAX_CAPTAIN`). */
export const CAPTAIN_MAX = 60;

/** One line of the captain picker; `kind` is null for a name typed earlier that is on no list. */
export interface CaptainEntry {
  name: string;
  kind: CaptainPerson['kind'] | null;
}

export interface CaptainList {
  /** The shop's recent captains, newest first, shown as one-tap chips; empty while searching. */
  recent: CaptainEntry[];
  /**
   * The list under the chips: every employee by name. While searching, every match instead,
   * recent names first. Logins are left out unless they were picked before (they then come
   * from `recent`), so the shop's own and script logins do not crowd the staff.
   */
  staff: CaptainEntry[];
  /** The typed name, when it is new: offered as "Use …". Null when blank, too long or already listed. */
  typed: string | null;
}

const key = (name: string) => name.trim().toLocaleLowerCase();

/** The picker's chips and list for what is typed (cafe-dine-in-ux I6, picker polish). */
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
    if (!k || seen.has(k)) continue;
    seen.add(k);
    const person = byKey.get(k);
    recent.push({ name: person?.name ?? name.trim(), kind: person?.kind ?? null });
  }
  const employees = people
    .filter((p) => p.kind === 'EMPLOYEE')
    .map((p) => ({ name: p.name, kind: p.kind }));
  const listed = byKey.has(wanted) || seen.has(wanted);
  const typedNew = typed && typed.length <= CAPTAIN_MAX && !listed ? typed : null;
  if (!wanted) return { recent, staff: employees, typed: null };
  const found = recent.filter((e) => matches(e.name));
  const foundKeys = new Set(found.map((e) => key(e.name)));
  const staff = [
    ...found,
    ...employees.filter((e) => matches(e.name) && !foundKeys.has(key(e.name))),
  ];
  return { recent: [], staff, typed: typedNew };
}

/** "RK" for Ravi Kumar, "BH" for Bhola: the circle beside a name. */
export function captainInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  const letters =
    words.length > 1
      ? [...words[0]][0] + [...words[words.length - 1]][0]
      : [...words[0]].slice(0, 2).join('');
  return letters.toLocaleUpperCase();
}

/** The card's and the panel header's line (I5). */
export function captainLineText(captainName: string | null | undefined): string {
  const name = captainName?.trim();
  return name ? `Captain: ${name}` : 'Pick captain';
}
