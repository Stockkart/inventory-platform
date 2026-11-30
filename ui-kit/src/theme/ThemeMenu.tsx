import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Button, type ButtonProps } from '../forms/Button';
import { Icon } from '../icons';
import { SegmentedControl } from '../patterns/SegmentedControl';
import { THEME_MODES, accentLabel, modeLabel } from './accents';
import { ThemeAccentPicker } from './ThemeAccentPicker';
import { useTheme } from './ThemeProvider';
import type { ThemeMode } from './types';
import styles from './theme.module.css';

export type ThemeMenuProps = Omit<
  ButtonProps,
  'children' | 'onClick' | 'leftIcon' | 'rightIcon' | 'aria-label'
>;

const MODE_ICONS: Record<ThemeMode, LucideIcon> = { light: Sun, dark: Moon, system: Monitor };

/**
 * Header control for the theme: a button showing the current mode that opens a small panel
 * with the mode (Light / Dark / System) and the accent swatches. Picks apply at once and the
 * panel stays open so several can be tried; Escape, an outside click or the button closes it.
 */
export function ThemeMenu({ variant = 'ghost', size = 'sm', className, ...props }: ThemeMenuProps) {
  const { mode, accent, setMode, setAccent } = useTheme();
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!anchorRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      anchorRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    // Start keyboard users on the current mode.
    panelRef.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus();
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const label = `Theme: ${modeLabel(mode)}, ${accentLabel(accent)}`;

  return (
    <span ref={anchorRef} className={styles.menuAnchor}>
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
        {...props}
      >
        <Icon icon={MODE_ICONS[mode]} size={size === 'lg' ? 'md' : 'sm'} />
      </Button>
      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-label="Theme"
          className={styles.menuPanel}
        >
          <div className={styles.menuSection}>
            <p className={styles.menuHeading}>Mode</p>
            <SegmentedControl
              aria-label="Mode"
              size="sm"
              className={styles.modeControl}
              value={mode}
              options={THEME_MODES.map((option) => ({ value: option.id, label: option.label }))}
              onChange={setMode}
            />
          </div>
          <div className={styles.menuSection}>
            <p className={styles.menuHeading}>Accent</p>
            <ThemeAccentPicker value={accent} onChange={setAccent} />
          </div>
        </div>
      ) : null}
    </span>
  );
}
