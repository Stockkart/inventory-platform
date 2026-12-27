/**
 * "Print without asking for a layout", a choice of this device (not of the shop or the user), so
 * the counter PC can skip the box while others keep it.
 */
const KEY = 'sk_skip_print_options';

export function getSkipPrintOptions(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function setSkipPrintOptions(skip: boolean): void {
  try {
    if (skip) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // Browsers blocking site data: the box keeps showing.
  }
}
