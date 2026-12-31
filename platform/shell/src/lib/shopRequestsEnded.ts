import { createContext } from 'react';

/**
 * From `DashboardRouteGuard` to the layout inside it: the shop's plan status and schema requests
 * have both ended, however they ended, so no shop type will come if none has.
 */
export const ShopRequestsEndedContext = createContext(false);
