import {
  ArrowLeftRight,
  Tags,
  Store,
  PackagePlus,
  Moon,
  MessageCircle,
  FileText,
  Contact,
  ClipboardCheck,
  Boxes,
  BellRing,
  BookOpen,
  CalendarClock,
  ChartLine,
  ChartPie,
  FileDown,
  HandCoins,
  IndianRupee,
  ListFilter,
  Percent,
  Printer,
  Receipt,
  ScanBarcode,
  Search,
  ShieldCheck,
  ShoppingCart,
  Tag,
  TriangleAlert,
  Undo2,
  UserRoundCheck,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import {
  Box,
  FeatureCard,
  FeatureGrid,
  MarketingFeatureRow,
  MarketingSection,
  type MarketingFeaturePoint,
  SectionHeading,
  type MarketingScreenshotImage,
} from '@inventory-platform/ui-kit';

/** Screens of a demo shop (sample data, no real customer), one per theme. */
function shot(name: string, alt: string): MarketingScreenshotImage {
  return {
    light: `/assets/home/${name}-light.webp`,
    dark: `/assets/home/${name}-dark.webp`,
    alt,
    width: 2358,
    height: 1240,
  };
}

interface FeatureRowItem {
  title: string;
  lead: string;
  points: MarketingFeaturePoint[];
  image: MarketingScreenshotImage;
}

/** All four crops are 2358 x 1240 (a wide strip of the screen at 2x). */
const rows: FeatureRowItem[] = [
  {
    title: 'Bill faster at the counter',
    lead: 'Scan a barcode or type a name and the item is on the bill. Prices, discounts and GST fill in for you, and every bill is kept in History.',
    points: [
      {
        icon: ScanBarcode,
        title: 'Scan or search',
        description: 'Add items with a barcode scanner or by name.',
      },
      {
        icon: Wallet,
        title: 'Any way to pay',
        description: 'Cash, online or credit, even on the same bill.',
      },
      {
        icon: Percent,
        title: 'GST done for you',
        description: 'Tax worked out on every line of the bill.',
      },
      {
        icon: Printer,
        title: 'Every bill kept',
        description: 'Find, view or print any invoice later.',
      },
    ],
    image: shot('history', 'StockKart sales history with invoices, customers and payment methods'),
  },
  {
    title: 'Find any product in a second',
    lead: 'Search by name, company, barcode, HSN or batch, then narrow down with filters. Stock, price and expiry are on every result.',
    points: [
      {
        icon: Search,
        title: 'One search box',
        description: 'Name, company, barcode, HSN or batch.',
      },
      {
        icon: ListFilter,
        title: 'Filters when you need them',
        description: 'Add only the filters that help, remove them in a tap.',
      },
      {
        icon: CalendarClock,
        title: 'Expiry first',
        description: 'Sort so the products expiring soonest come first.',
      },
      {
        icon: ShoppingCart,
        title: 'Straight to the bill',
        description: 'Add to the cart from any result.',
      },
    ],
    image: shot('search', 'StockKart product search with product cards showing stock and prices'),
  },
  {
    title: 'See how the shop is doing',
    lead: 'Revenue, orders and tax for any period, day by day. Profit, inventory, vendor and customer reports are one tab away.',
    points: [
      {
        icon: ChartLine,
        title: 'Any period',
        description: 'Day, week or month, for the dates you pick.',
      },
      {
        icon: ArrowLeftRight,
        title: 'Compare',
        description: 'See how this period did against the last one.',
      },
      {
        icon: ChartPie,
        title: 'Every angle',
        description: 'Profit, inventory, vendor and customer reports.',
      },
      {
        icon: Receipt,
        title: 'Tax at a glance',
        description: 'Tax collected and discounts given, in one place.',
      },
    ],
    image: shot('analytics', 'StockKart revenue chart for the last two weeks'),
  },
  {
    title: 'Know what is on the shelf',
    lead: 'Every lot with its cost and selling value. Low and dead stock are flagged, and expiry reminders come before it is too late.',
    points: [
      {
        icon: IndianRupee,
        title: 'Stock value',
        description: 'At cost and at selling price, always current.',
      },
      {
        icon: TriangleAlert,
        title: 'Low and dead stock',
        description: 'Flagged, so you can reorder or clear it.',
      },
      {
        icon: BellRing,
        title: 'Reminders',
        description: 'Expiry and custom reminders before it is too late.',
      },
      {
        icon: FileDown,
        title: 'Export',
        description: 'Download the stock report as Excel or PDF.',
      },
    ],
    image: shot('stock', 'StockKart stock report with lot valuation and low-stock flags'),
  },
];

interface CapabilityItem {
  icon: LucideIcon;
  title: string;
  description: string;
}

/** Every area of the app, one line each (the four rows above show the biggest ones). */
const capabilities: CapabilityItem[] = [
  {
    icon: ScanBarcode,
    title: 'Billing',
    description: 'Scan or search, then take cash, online or credit.',
  },
  {
    icon: FileText,
    title: 'Estimates',
    description: 'Quotes you can lock, print and turn into bills.',
  },
  {
    icon: PackagePlus,
    title: 'Product entry',
    description: 'Add stock one by one or import a sheet.',
  },
  { icon: Search, title: 'Product search', description: 'Name, company, barcode, HSN or batch.' },
  { icon: Tags, title: 'Pricing', description: 'Rates and rate rules for every product.' },
  { icon: Tag, title: 'Barcode labels', description: 'Design and print price stickers.' },
  {
    icon: ClipboardCheck,
    title: 'Stock corrections',
    description: 'Fix counts, with an approval step.',
  },
  {
    icon: Boxes,
    title: 'Stock report',
    description: 'Value, low and dead stock, as Excel or PDF.',
  },
  { icon: BellRing, title: 'Reminders', description: 'Low stock and expiry alerts in time.' },
  {
    icon: ChartLine,
    title: 'Analytics',
    description: 'Sales, profit, inventory, vendor and customer reports.',
  },
  {
    icon: BookOpen,
    title: 'Accounting',
    description: 'Journal, ledger, trial balance, P&L, balance sheet.',
  },
  {
    icon: Percent,
    title: 'GST returns',
    description: 'GSTR-1, GSTR-2 and GSTR-3B files for filing.',
  },
  {
    icon: HandCoins,
    title: 'Credit',
    description: 'What customers owe you and what you owe vendors.',
  },
  { icon: Contact, title: 'Customers and vendors', description: 'Every party with their history.' },
  { icon: Undo2, title: 'Returns', description: 'Customer refunds and returns to vendors.' },
  {
    icon: MessageCircle,
    title: 'WhatsApp messages',
    description: 'Send templates to the customers you pick.',
  },
  {
    icon: UserRoundCheck,
    title: 'Staff and HR',
    description: 'Attendance app, leave and payroll.',
  },
  {
    icon: ShieldCheck,
    title: 'Team and roles',
    description: 'Invite your team and choose what each can do.',
  },
  { icon: Store, title: 'Many shops', description: 'Switch between your shops with one login.' },
  { icon: Moon, title: 'Light and dark', description: 'Five colour themes, on any screen size.' },
];

export function Features() {
  return (
    <>
      <Box id="features">
        {rows.map((row, index) => (
          <MarketingFeatureRow
            key={row.title}
            title={row.title}
            lead={row.lead}
            points={row.points}
            image={row.image}
            reverse={index % 2 === 1}
          />
        ))}
      </Box>
      <MarketingSection id="all-features" tone="canvas" density="snug">
        <SectionHeading
          title="All features"
          lead="Everything your business needs, in one app and one login."
        />
        <FeatureGrid>
          {capabilities.map((item) => (
            <FeatureCard
              key={item.title}
              compact
              icon={item.icon}
              title={item.title}
              description={item.description}
            />
          ))}
        </FeatureGrid>
      </MarketingSection>
    </>
  );
}
