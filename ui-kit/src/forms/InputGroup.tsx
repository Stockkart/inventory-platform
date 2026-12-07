import type { ReactNode } from 'react';
import { cn } from '../utils/cn';
import styles from './forms.module.css';

export interface InputGroupProps {
  /** The main `Input` followed by a trailing control: a `Select`, a unit or a small button. */
  children: ReactNode;
  hasError?: boolean;
  className?: string;
}

/**
 * One field-shaped box holding an input and a trailing control side by side, e.g. an amount
 * with the GST choice for it. The box draws the border and focus ring; mark the input
 * `className={inputGroupClasses.main}` and the trailing control `inputGroupClasses.addon` so
 * they drop their own borders and share the box.
 */
export function InputGroup({ children, hasError, className }: InputGroupProps) {
  return (
    <div
      className={cn(styles.inputGroup, hasError && styles.inputGroupError, className)}
      data-sk-input-group=""
    >
      {children}
    </div>
  );
}

/** Class names for the controls inside an `InputGroup`. */
export const inputGroupClasses = {
  main: styles.inputGroupMain,
  addon: styles.inputGroupAddon,
  prefix: styles.inputGroupPrefix,
} as const;
