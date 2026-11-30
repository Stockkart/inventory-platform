import type { LucideIcon } from 'lucide-react';
import { cn } from '../utils/cn';
import { useRevealOnScroll } from '../utils/useRevealOnScroll';
import { Box, Text } from '../layout';
import { Icon } from '../icons';
import { MarketingScreenshot, type MarketingScreenshotImage } from './MarketingScreenshot';
import styles from './MarketingFeatureRow.module.css';

/** One point under the screenshot: an icon, a few words, and one plain sentence. */
export interface MarketingFeaturePoint {
  icon: LucideIcon;
  title: string;
  description: string;
}

export interface MarketingFeatureRowProps {
  title: string;
  lead: string;
  points: MarketingFeaturePoint[];
  /** A wide, short crop of the product screen. */
  image: MarketingScreenshotImage;
  /** Put the screenshot on the right (alternate rows for rhythm). */
  reverse?: boolean;
  className?: string;
}

/**
 * One feature on the landing page: a large title with a lead beside it, then a wide, short product
 * screenshot across about two thirds of the row with the points stacked beside it. Fades up once
 * on scroll.
 */
export function MarketingFeatureRow({
  title,
  lead,
  points,
  image,
  reverse = false,
  className,
}: MarketingFeatureRowProps) {
  const { ref, reveal } = useRevealOnScroll<HTMLElement>();
  return (
    <Box
      as="section"
      ref={ref}
      data-reveal={reveal}
      className={cn(styles.row, reverse && styles.reverse, className)}
    >
      <Box className={styles.inner}>
        <Box className={styles.head}>
          <Text as="h2" className={styles.title}>
            {title}
          </Text>
          <Text as="p" className={styles.lead}>
            {lead}
          </Text>
        </Box>
        <Box className={styles.body}>
          <MarketingScreenshot image={image} className={styles.shot} />
          <Box as="ul" className={styles.points}>
            {points.map((point) => (
              <Box as="li" key={point.title} className={styles.point}>
                <Box as="span" className={styles.pointIcon} aria-hidden>
                  <Icon icon={point.icon} size="sm" />
                </Box>
                <Text as="h3" className={styles.pointTitle}>
                  {point.title}
                </Text>
                <Text as="p" className={styles.pointText}>
                  {point.description}
                </Text>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
