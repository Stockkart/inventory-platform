import type { ReactNode } from 'react';
import { cn } from '../utils/cn';
import { Box, Inline, Stack, Text } from '../layout';
import { MarketingScreenshot, type MarketingScreenshotImage } from './MarketingScreenshot';
import styles from './MarketingHero.module.css';

export interface MarketingHeroProps {
  headline: string;
  support: string;
  actions: ReactNode;
  /** The product in a browser frame under the copy. */
  screenshot: MarketingScreenshotImage;
  className?: string;
}

/**
 * Landing hero: headline, support line and actions on the left, a real product screenshot in a
 * browser frame on the right (stacked on narrow screens). Copy and frame rise in once on load;
 * nothing moves after that (and nothing moves at all with reduced motion).
 */
export function MarketingHero({
  headline,
  support,
  actions,
  screenshot,
  className,
}: MarketingHeroProps) {
  return (
    <Box as="section" className={cn(styles.hero, className)}>
      <Box className={styles.inner}>
        <Stack gap="lg" align="start" className={styles.content}>
          <Text as="h1" className={styles.headline}>
            {headline}
          </Text>
          <Text as="p" className={styles.support}>
            {support}
          </Text>
          <Inline gap="md" flexWrap className={styles.actions}>
            {actions}
          </Inline>
        </Stack>

        <Box className={styles.stage}>
          <MarketingScreenshot image={screenshot} browserBar className={styles.frame} />
        </Box>
      </Box>
    </Box>
  );
}
