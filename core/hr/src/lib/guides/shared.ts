import { guideTarget } from '@inventory-platform/routing';

/**
 * The tab buttons of a ui-kit `Tabs` wrapped in a marked Box. The Box also holds the open panel,
 * so pointing at the Box would light up the whole page.
 */
export function tabListTarget(mark: string): string {
  return `${guideTarget(mark)} [role="tablist"]`;
}
