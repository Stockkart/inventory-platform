import type { ReactNode } from 'react';
import { cn } from '../utils/cn';
import { Box } from '../layout';
import styles from './FeatureGrid.module.css';

export interface FeatureGridProps {
  children: ReactNode;
  /** Columns on wide screens (default 4); 3 fills the row with three items. */
  columns?: 3 | 4;
  className?: string;
}

export function FeatureGrid({ children, columns = 4, className }: FeatureGridProps) {
  return (
    <Box className={cn(styles.grid, columns === 3 && styles.gridThree, className)}>{children}</Box>
  );
}
