import { cn } from '../utils/cn';
import { Box } from '../layout/Box';
import styles from './icons.module.css';

export interface BrandLogoProps {
  /** `wordmark` is the full STOCKKART logo; `mark` is the square shop icon. */
  variant?: 'wordmark' | 'mark';
  /** Sets the height (the width follows the logo's shape). */
  className?: string;
}

/**
 * The StockKart logo, filled with `--sk-gradient-brand-logo` (cyan to blue). The colour is the
 * brand's own: it does not follow the theme mode or the accent the user picks.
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
