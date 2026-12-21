import type { ReactNode } from 'react';
import { cn } from '../utils/cn';
import type { SpacingScale } from '../utils/types';
import styles from './Grid.module.css';

export interface GridProps {
  children?: ReactNode;
  className?: string;
  columns?: 1 | 2 | 3 | 4;
  gap?: SpacingScale;
  width?: 'full';
  /** At <=767.98px, 2 and 3 columns become 1 and 4 become 2. */
  collapse?: boolean;
}

export function Grid({
  children,
  className,
  columns = 1,
  gap = 'md',
  width,
  collapse = false,
}: GridProps) {
  return (
    <div
      className={cn(
        styles.grid,
        styles[`cols-${columns}`],
        styles[`gap-${gap}`],
        width === 'full' && styles['w-full'],
        collapse && styles.collapsePhone,
        className,
      )}
    >
      {children}
    </div>
  );
}
