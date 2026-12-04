import { Fragment } from 'react';
import styles from './KeyChips.module.css';
import { cn } from '../utils/cn';

export interface KeyChipsProps {
  /** Alternatives, each a list of key segments: `[['Ctrl', 'K'], ['/']]` → "Ctrl + K or /". */
  alternatives: string[][];
  className?: string;
}

/** Keyboard keys as small chips, the same look everywhere a key is named. */
export function KeyChips({ alternatives, className }: KeyChipsProps) {
  return (
    <span className={cn(styles.chips, className)}>
      {alternatives.map((segments, altIdx) => (
        <Fragment key={altIdx}>
          {altIdx > 0 ? <span className={styles.joiner}>or</span> : null}
          {segments.map((segment, segIdx) => (
            <Fragment key={`${segment}-${segIdx}`}>
              {segIdx > 0 ? <span className={styles.joiner}>+</span> : null}
              <kbd className={styles.key}>{segment}</kbd>
            </Fragment>
          ))}
        </Fragment>
      ))}
    </span>
  );
}
