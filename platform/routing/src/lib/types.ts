import type { ComponentType } from 'react';
import type { SellSurface } from '@inventory-platform/access';
import type { NavIconName } from './nav-icon-name';

export interface LazyRouteModule {
  index?: boolean;
  path?: string;
  /** Route module file relative to the domain package `src/` root (e.g. `routes/journal.tsx`). */
  file: string;
  lazy: () => Promise<{ default: unknown; meta?: unknown }>;
  children?: LazyRouteModule[];
}

export interface RouteModule {
  path: string;
  children?: LazyRouteModule[];
}

export interface NavContributionItem {
  path: string;
  label: string;
  icon: NavIconName;
  /**
   * Plan feature (API `PlanFeature`, e.g. `ACCOUNTING`) the shop's plan must include. Gates the
   * nav item and every dashboard path under it.
   */
  requiresFeature?: string;
}

export interface NavContribution {
  groupId: string;
  label: string;
  icon: NavIconName;
  requiredCapability?: string;
  /** Plan feature for every item of this contribution; an item's own `requiresFeature` wins. */
  requiresFeature?: string;
  items: NavContributionItem[];
}

export interface VerticalPluginSellSurface {
  sellSurface: SellSurface;
  /** Dashboard route for this sell mode (e.g. `/dashboard/menu-sell`). */
  path: string;
  load: () => Promise<{ default: unknown }>;
}

/** Props the Sell screen hands to every plugin-contributed sell action. */
export interface SellActionSlotProps {
  /** Server-side cart the action operates on; `null` before one exists. */
  purchaseId: string | null;
  /** True while the cart is loading or saving, so actions can hold off. */
  disabled?: boolean;
  /**
   * Await before acting on the cart, when given: it waits for every change made on screen to be
   * saved. On false the screen shows what failed and the action must not go ahead.
   */
  flushSaves?: () => Promise<boolean>;
  /** True when all there is to send is a cancellation, so the action can say so. */
  cancellationOnly?: boolean;
  /** Call once a round has reached the kitchen: it changes the bill, so read it again. */
  onSent?: () => void;
}

export interface VerticalPluginSellAction {
  /** Stable key for the rendered slot (e.g. `cafe-print-kot`). */
  id: string;
  load: () => Promise<{ default: ComponentType<SellActionSlotProps> }>;
}

export interface VerticalPlugin {
  id: string;
  loadRoutes?: () => Promise<{ default: RouteModule | RouteModule[] }>;
  navContributions?: NavContribution[];
  sellSurfaces?: VerticalPluginSellSurface[];
  /**
   * Extra actions mounted on the Sell screen for this vertical.
   *
   * Must be referentially stable: `VerticalSellActions` memoises `lazy(action.load)` on
   * this array's identity, so a vertical that builds it inline on every render hands the
   * slot a new lazy component each time and the action remounts in a loop. Define it once
   * at module scope.
   */
  sellActions?: VerticalPluginSellAction[];
}

export type VerticalPluginLoader = () => Promise<VerticalPlugin>;
