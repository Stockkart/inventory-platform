import { KeyChips } from './KeyChips';
import styles from './KeyStrip.module.css';
import { cn } from '../utils/cn';

export interface KeyStripItem {
  /** Key segments, e.g. `['F8']` or `['Alt', 'P']`. */
  keys: string[];
  label: string;
}

export interface KeyStripProps {
  items: KeyStripItem[];
  className?: string;
  'aria-label'?: string;
  /** Marks the strip so a page tour can point at it. */
  'data-guide'?: string;
}

/** The page's keys in one flat bar; renders nothing without items. */
export function KeyStrip({
  items,
  className,
  'aria-label': ariaLabel = 'Page keys',
  'data-guide': dataGuide,
}: KeyStripProps) {
  if (items.length === 0) return null;
  return (
    <div
      className={cn(styles.strip, className)}
      role="toolbar"
      aria-label={ariaLabel}
      data-guide={dataGuide}
    >
      {items.map((item) => (
        <span key={`${item.keys.join('+')}-${item.label}`} className={styles.item}>
          <KeyChips alternatives={[item.keys]} />
          <span className={styles.label}>{item.label}</span>
        </span>
      ))}
    </div>
  );
}
