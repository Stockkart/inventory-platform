import { Check } from 'lucide-react';
import { useRef, type KeyboardEvent } from 'react';
import { Icon } from '../icons';
import { cn } from '../utils/cn';
import { THEME_ACCENTS } from './accents';
import type { ThemeAccent } from './types';
import styles from './theme.module.css';

export interface ThemeAccentPickerProps {
  /** Null when nothing is picked yet. */
  value: ThemeAccent | null;
  onChange: (accent: ThemeAccent) => void;
  /** `sm` for the header menu, `lg` for the Appearance tab. */
  size?: 'sm' | 'lg';
  'aria-label'?: string;
  className?: string;
}

const NEXT_KEYS = ['ArrowRight', 'ArrowDown'];
const PREV_KEYS = ['ArrowLeft', 'ArrowUp'];

/** Radio group of accent swatches. Arrow keys move and pick, as in a native radio group. */
export function ThemeAccentPicker({
  value,
  onChange,
  size = 'sm',
  'aria-label': ariaLabel = 'Accent colour',
  className,
}: ThemeAccentPickerProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = -1;
    if (NEXT_KEYS.includes(event.key)) next = (index + 1) % THEME_ACCENTS.length;
    else if (PREV_KEYS.includes(event.key))
      next = (index - 1 + THEME_ACCENTS.length) % THEME_ACCENTS.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = THEME_ACCENTS.length - 1;
    if (next < 0) return;
    event.preventDefault();
    onChange(THEME_ACCENTS[next].id);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(styles.accentGroup, size === 'lg' && styles.accentGroupLg, className)}
    >
      {THEME_ACCENTS.map((accent, index) => {
        const checked = accent.id === value;
        return (
          <button
            key={accent.id}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked || (value === null && index === 0) ? 0 : -1}
            className={cn(
              styles.accentOption,
              size === 'lg' && styles.accentOptionLg,
              checked && styles.accentOptionChecked,
            )}
            onClick={() => onChange(accent.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            <span aria-hidden className={cn(styles.accentSwatch, styles[`swatch-${accent.id}`])} />
            <span className={styles.accentName}>{accent.label}</span>
            {checked ? (
              <span aria-hidden className={styles.accentCheck}>
                <Icon icon={Check} size="sm" />
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
