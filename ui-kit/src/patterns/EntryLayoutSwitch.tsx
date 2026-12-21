import { ViewModeToggle } from './ViewModeToggle';
import { setEntryLayout, useEntryLayout } from '../utils/entryLayout';
import { cn } from '../utils/cn';
import styles from './EntryLayoutSwitch.module.css';

export type EntryLayoutSwitchProps = { className?: string };

/** Grid/Cards choice for entry screens; saved per device (see `useEntryLayout`). */
export function EntryLayoutSwitch({ className }: EntryLayoutSwitchProps) {
  const layout = useEntryLayout();
  return (
    <ViewModeToggle
      className={cn(styles.switch, className)}
      aria-label="Entry layout"
      listLabel="Cards"
      gridLabel="Grid"
      value={layout === 'cards' ? 'list' : 'grid'}
      onChange={(mode) => setEntryLayout(mode === 'list' ? 'cards' : 'grid')}
    />
  );
}
