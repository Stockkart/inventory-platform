import { cn } from '../utils/cn';
import { Box } from '../layout/Box';
import styles from './icons.module.css';

export interface BrandLogoProps {
  /** `wordmark` is the full STOCKKART logo; `mark` is the square shop icon. */
  variant?: 'wordmark' | 'mark';
  /** Sets the height (the width follows the logo's shape) and, if needed, the colour. */
  className?: string;
}

/**
 * The StockKart logo, drawn in the current text colour. The colour defaults to
 * `--sk-color-brand-logo`: the accent the user picks in light mode, always white in dark mode.
 * The logo images are one flat colour, used as a CSS mask.
 */
export function BrandLogo({ variant = 'wordmark', className }: BrandLogoProps) {
  return (
    <Box
      as="span"
      role="img"
      aria-label="StockKart"
      className={cn(
        styles.brandLogo,
        variant === 'mark' ? styles.brandLogoMark : styles.brandLogoWordmark,
        className,
      )}
    />
  );
}
