import { useHrHeaderNotifications } from '@inventory-platform/hr';

/**
 * Domain notifications for the dashboard header bell. The shell cannot import domains, so the
 * app passes this hook to `DashboardLayout`. HR is the only source today; a second one would be
 * called here too and its rows merged.
 */
export function useComposedHeaderNotifications(): ReturnType<typeof useHrHeaderNotifications> {
  return useHrHeaderNotifications();
}
