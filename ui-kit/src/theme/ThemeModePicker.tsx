import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { useRef, type KeyboardEvent } from 'react';
import { Icon } from '../icons';
import { cn } from '../utils/cn';
import { THEME_MODES } from './accents';
import type { ThemeMode } from './types';
import styles from './theme.module.css';

export interface ThemeModePickerProps {
  value: ThemeMode;
  onChange: (mode: ThemeMode) => void;
  'aria-label'?: string;
  className?: string;
}

const ICONS: Record<ThemeMode, LucideIcon> = { light: Sun, dark: Moon, system: Monitor };

function ModeArt({ mode }: { mode: ThemeMode }) {
  const halves = mode === 'system' ? (['light', 'dark'] as const) : [mode];
  return (
    <span aria-hidden className={styles.modeArt}>
      {halves.map((half) => (
        <span
          key={half}
          className={cn(
            styles.modeArtHalf,
            half === 'light' ? styles.modeArtLight : styles.modeArtDark,
          )}
        >
          <span className={styles.modeArtBar} />
          <span className={styles.modeArtBar} />
          <span className={styles.modeArtBar} />
        </span>
      ))}
    </span>
  );
}

/** Light / Dark / System as large cards with a small drawing of each (Appearance tab). */
export function ThemeModePicker({
  value,
  onChange,
  'aria-label': ariaLabel = 'Mode',
  className,
}: ThemeModePickerProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
        ? -1
        : 0;
    if (!step) return;
    event.preventDefault();
    const next = (index + step + THEME_MODES.length) % THEME_MODES.length;
    onChange(THEME_MODES[next].id);
    refs.current[next]?.focus();
  };

  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn(styles.modeGroup, className)}>
      {THEME_MODES.map((option, index) => {
        const checked = option.id === value;
        return (
          <button
            key={option.id}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            className={cn(styles.modeOption, checked && styles.modeOptionChecked)}
            onClick={() => onChange(option.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            <ModeArt mode={option.id} />
            <span className={styles.modeOptionLabel}>
              <Icon icon={ICONS[option.id]} size="sm" />
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
