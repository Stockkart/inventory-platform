export type ReminderStatus = 'PENDING' | 'COMPLETED';
export type ReminderType = 'EXPIRY' | 'CUSTOM' | null;

export interface ReminderInventorySummary {
  id: string | null;
  lotId: string | null;
  name: string;
  companyName: string;
  location: string;
  vendorId: string | null;
  batchNo: string | null;
  maximumRetailPrice: number;
  costPrice: number;
  priceToRetail: number;
}

export interface ReminderDetail {
  id: string;
  inventoryId: string | null;
  reminderAt: string;
  expiryDate: string | null;
  snoozeDays: number;
  notes: string | null;
  status: ReminderStatus;
  type: ReminderType;
  inventory: ReminderInventorySummary | null;
}

export interface ReminderNotification {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  type: 'REMINDER_DUE' | 'INVENTORY_LOW';
}

export type InventoryLowEvent = {
  shopId: string;
  inventoryId: string;
  productName: string;
  currentCount: number;
  threshold: number;
};

export interface CustomReminderInput {
  reminderAt: string;
  endDate: string;
  notes?: string;
}

export interface PageMeta {
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

/**
 * A notification from a domain (HR today) shown in the dashboard header bell next to reminders
 * and low-stock alerts. The shell cannot import domains, so the app passes it a hook returning a
 * `HeaderNotificationSource` (composed in plugin-registry).
 */
export interface HeaderNotification {
  id: string;
  title: string;
  message: string;
  /** ISO time; the bell lists newest first across every source. */
  createdAt: string;
  read: boolean;
  /** Where a click on the row goes. */
  path: string;
}

export interface HeaderNotificationSource {
  items: HeaderNotification[];
  /** Mark one row read (the shell then navigates to its `path`). */
  markRead: (id: string) => void;
  /** "Clear all" in the bell: mark every row read and stop listing them. */
  clearAll: () => void;
}
