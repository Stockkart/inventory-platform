import type { ReactNode } from 'react';
import { Crown } from 'lucide-react';
import { cn } from '../utils/cn';
import { Box, Stack, Text } from '../layout';
import { Icon } from '../icons';
import styles from './UpgradeLock.module.css';

export interface PremiumCrownProps {
  /** `sm` sits beside a nav label, `lg` heads the upgrade panel. */
  size?: 'sm' | 'lg';
  /** Spoken name; omit when the text next to it already says the item is locked. */
  label?: string;
  className?: string;
}

/** Lime tile with a crown: marks a screen the shop's plan does not include. */
export function PremiumCrown({ size = 'sm', label, className }: PremiumCrownProps) {
  return (
    <Box
      as="span"
      className={cn(styles.crown, size === 'lg' ? styles.crownLg : styles.crownSm, className)}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <Icon icon={Crown} size={size === 'lg' ? 28 : 12} strokeWidth={2.25} />
    </Box>
  );
}

export interface UpgradeLockProps {
  /** What the plan lacks, e.g. "Accounting (journal, ledgers, reports)". */
  featureName: string;
  title?: string;
  description?: ReactNode;
  /** The upgrade button; the caller owns navigation. */
  action: ReactNode;
  className?: string;
}

/** Full-screen notice shown in place of a screen the shop's plan does not include. */
export function UpgradeLock({
  featureName,
  title = 'Upgrade to unlock',
  description,
  action,
  className,
}: UpgradeLockProps) {
  return (
    <Box className={cn(styles.wrap, className)}>
      <Stack className={styles.card} align="center" gap="md">
        <PremiumCrown size="lg" />
        <Stack align="center" gap="xs">
          <Text as="h2" variant="heading2" className={styles.title}>
            {title}
          </Text>
          <Text as="p" className={styles.feature}>
            {featureName}
          </Text>
          <Text as="p" color="secondary" className={styles.description}>
            {description ?? 'Your current plan does not include this. Upgrade your plan to use it.'}
          </Text>
        </Stack>
        {action}
      </Stack>
    </Box>
  );
}
