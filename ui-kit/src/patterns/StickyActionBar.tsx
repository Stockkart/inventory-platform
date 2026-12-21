import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../utils/cn';
import { useKeyboardInset } from '../utils/useKeyboardInset';
import styles from './StickyActionBar.module.css';

/** Extra DOM props (`data-guide`, `aria-*`, `id`) land on the wrapper. */
export interface StickyActionBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  children: ReactNode;
  className?: string;
  /** Many small actions (counter shortcuts): one row that scrolls sideways on a phone instead of wrapping onto several rows. */
  scroll?: boolean;
}

/**
 * Primary page actions. Inline row on a laptop; pinned to the bottom of the scroll container on
 * phones/tablets/touch, riding above the on-screen keyboard.
 * `position: sticky` only works as a direct child of the page scroll container whose content is
 * taller than the viewport; nested in a non-scrolling wrapper it just sits inline.
 */
export function StickyActionBar({ children, className, scroll, ...rest }: StickyActionBarProps) {
  useKeyboardInset(true);
  return (
    <div {...rest} className={cn(styles.bar, scroll && styles.barScroll, className)}>
      {children}
    </div>
  );
}
