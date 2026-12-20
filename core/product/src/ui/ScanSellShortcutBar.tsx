import { Button } from '@inventory-platform/ui-kit';

export interface ScanSellShortcutItem {
  id: string;
  label: string;
  /** Desktop key, shown as a hint. */
  desktop: string;
  run: () => void;
}

/**
 * Tap equivalents of the counter keys (F2/F4/F6/F7/F8/F9/Esc). The page passes the very list
 * `usePageShortcuts` registers, so a tap does exactly what the key does.
 */
export function ScanSellShortcutBar({ shortcuts }: { shortcuts: ScanSellShortcutItem[] }) {
  return (
    <>
      {shortcuts.map((s) => (
        <Button key={s.id} type="button" variant="outline" size="sm" onClick={s.run}>
          {s.label} ({s.desktop})
        </Button>
      ))}
    </>
  );
}
