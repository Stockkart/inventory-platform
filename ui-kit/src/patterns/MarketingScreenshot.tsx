import { cn } from '../utils/cn';
import { Box } from '../layout';
import styles from './MarketingScreenshot.module.css';

/** A product screenshot in each theme; the one matching the page theme is shown. */
export interface MarketingScreenshotImage {
  light: string;
  dark: string;
  alt: string;
  /** Intrinsic size, so the frame keeps its shape while the image loads. */
  width: number;
  height: number;
}

export interface MarketingScreenshotProps {
  image: MarketingScreenshotImage;
  /** Three dots on top, like a browser window (the hero). Feature panels go without. */
  browserBar?: boolean;
  className?: string;
}

/** A framed product screenshot for marketing pages, swapping light and dark with the theme. */
export function MarketingScreenshot({
  image,
  browserBar = false,
  className,
}: MarketingScreenshotProps) {
  return (
    <Box className={cn(styles.frame, className)}>
      {browserBar ? (
        <Box className={styles.bar} aria-hidden>
          <Box as="span" className={styles.dot} />
          <Box as="span" className={styles.dot} />
          <Box as="span" className={styles.dot} />
        </Box>
      ) : null}
      {/* Both load lazily; the hidden one is display:none, so the browser skips it. */}
      <img
        src={image.light}
        alt={image.alt}
        width={image.width}
        height={image.height}
        loading="lazy"
        decoding="async"
        className={cn(styles.shot, styles.shotLight)}
      />
      <img
        src={image.dark}
        alt={image.alt}
        width={image.width}
        height={image.height}
        loading="lazy"
        decoding="async"
        className={cn(styles.shot, styles.shotDark)}
      />
    </Box>
  );
}
