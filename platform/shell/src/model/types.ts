// Dashboard types
export interface DashboardKeyMetrics {
  totalProducts: number;
  totalRevenueToday: number;
  ordersToday: number;
  lowStockItemsCount: number;
  averageOrderValue: number;
  totalCustomers: number;
  totalRevenueAllTime: number;
  totalOrdersAllTime: number;
}

export interface LowStockItem {
  inventoryId: string;
  name: string;
  currentCount: number;
  threshold: number;
  lotId: string;
  barcode: string;
  /** Pricing document ID; null for legacy inventories without pricing */
  pricingId?: string | null;
}

export interface RevenueBreakdown {
  today: number;
  yesterday: number;
  thisWeek: number;
  thisMonth: number;
  percentageChangeToday: number;
}

export interface ProductInsights {
  totalUniqueProducts: number;
  productsAddedToday: number;
  productsAddedThisWeek: number;
  productsAddedThisMonth: number;
  outOfStockItems: number;
}

export interface SalesTrendDataPoint {
  date: string;
  revenue: number;
  orderCount: number;
}

export interface SalesTrend {
  last7Days: SalesTrendDataPoint[];
  bestDayRevenue: number;
  bestDayDate: string;
}

/** The four rows of the owner's "Get started" card (spec guided-tour R5). */
export interface GettingStartedStatus {
  hasProduct: boolean;
  hasSale: boolean;
  invoiceSetUp: boolean;
  hasStaff: boolean;
}

export interface DashboardData {
  keyMetrics: DashboardKeyMetrics;
  lowStockItems: LowStockItem[];
  revenueBreakdown: RevenueBreakdown;
  productInsights: ProductInsights;
  salesTrend: SalesTrend;
}

/** One MP4 file of a hosted help video. */
export interface TutorialMediaSource {
  url: string;
  height: number;
}

/** Help video files we host (Cloudflare R2 behind media.stockkart.co.in). */
export interface TutorialMedia {
  provider: 'R2' | string;
  sources: TutorialMediaSource[];
  posterUrl: string | null;
  durationSec: number | null;
}

/** Help video returned by {@code GET /api/v1/resources}: hosted MP4s or a YouTube link. */
export interface TutorialResourceResponse {
  id: string;
  videoKey: string;
  title: string;
  description: string;
  youtubeUrl: string | null;
  youtubeVideoId: string | null;
  /** Set for videos we host; when present it is played instead of YouTube. */
  media?: TutorialMedia | null;
  routePaths: string[];
  sortOrder: number;
}
