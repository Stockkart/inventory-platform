import { KeyStrip } from '@inventory-platform/ui-kit';
import { getAltLabel, getDashboardModLabel, keyNameToSegments } from './dashboardHotkeys';
import { usePageShortcutList, type ResolvedShortcut } from './pageShortcuts';
import { PAGE_KEYS_GUIDE } from '@inventory-platform/routing';

/**
 * The open page's keys as one flat bar at the bottom of the dashboard (`F8 Payment · F4 Customer`).
 * Fed by `usePageShortcuts`; a page that declares nothing shows no strip. A layer over the page
 * passes its own keys (`usePageShortcuts(…, { layer: true })` returns them) and shows the strip
 * inside itself.
 */
export function PageKeyStrip({ shortcuts: given }: { shortcuts?: ResolvedShortcut[] }) {
  const listed = usePageShortcutList();
  const shortcuts = given ?? listed;
  const modLabel = getDashboardModLabel();
  const altLabel = getAltLabel();
  const items = shortcuts
    .filter((s) => s.showInStrip !== false)
    .map((s) => ({ keys: keyNameToSegments(s.key, modLabel, altLabel), label: s.label }));
  return <KeyStrip items={items} data-guide={PAGE_KEYS_GUIDE} />;
}
