import { useState, type ReactNode } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  DotsMenu,
  Icon,
  IconButton,
  Inline,
  Text,
  cn,
  productChrome,
  type DotsMenuItem,
} from '@inventory-platform/ui-kit';
import type { TableContext } from '../lib/tableSell';

export interface TableSellHeaderProps {
  table: TableContext;
  /** The table may get another customer's bill beside this one. */
  canAddBill: boolean;
  canCancel: boolean;
  /** The bill has items to remove. */
  canClear: boolean;
  onDineIn: () => void;
  onNewBill: () => void;
  /** Called once the cashier has confirmed. */
  onCancelBill: () => void;
  /** Asks the screen to clear the cart; the screen confirms first. */
  onClearCart: () => void;
  busy: boolean;
  /**
   * Shown as the header of the order panel over the Dine In board (cafe-dine-in-ux E6): the way
   * back reads "Tables", and a ✕ sits where a layer has it.
   */
  inPanel?: boolean;
  /** More lines for the "⋯ More" menu, after the screen's own (Dine In's panel, cafe-dine-in-ux H3). */
  moreItems?: DotsMenuItem[];
  /** Beside the table's name (Dine In's panel: the guest's captain, cafe-dine-in-ux I5). */
  extra?: ReactNode;
}

/**
 * Names the cafe table that Sell is open for, and leads back to the Dine In grid. The actions
 * that are not the next step sit in one "⋯" menu, away from the main button (cafe-dine-in-ux C4).
 */
export function TableSellHeader({
  table,
  canAddBill,
  canCancel,
  canClear,
  onDineIn,
  onNewBill,
  onCancelBill,
  onClearCart,
  busy,
  inPanel = false,
  moreItems = [],
  extra,
}: TableSellHeaderProps) {
  const [confirming, setConfirming] = useState(false);
  const items: DotsMenuItem[] = [
    ...(canAddBill ? [{ id: 'new', label: 'New bill', onSelect: onNewBill, disabled: busy }] : []),
    ...(canClear
      ? [{ id: 'clear', label: 'Clear cart', onSelect: onClearCart, disabled: busy }]
      : []),
    ...(canCancel
      ? [
          {
            id: 'cancel',
            label: 'Cancel bill',
            onSelect: () => setConfirming(true),
            disabled: busy,
          },
        ]
      : []),
    ...moreItems,
  ];
  return (
    <Inline
      gap="sm"
      align="center"
      justify="between"
      width="full"
      className={cn(productChrome.cafeTableSellHeader, inPanel && productChrome.cafePanelHeader)}
    >
      <Inline gap="sm" align="center" flexWrap>
        <Button type="button" variant="outline" size="sm" onClick={onDineIn} disabled={busy}>
          <Icon icon={ArrowLeft} size="sm" />
          {inPanel ? 'Tables' : 'Dine In'}
        </Button>
        <Text as="h2" variant="title">
          {table.tableName}
        </Text>
        {extra}
      </Inline>
      <Inline gap="sm" align="center">
        {items.length ? (
          <DotsMenu label={`More for ${table.tableName}`} text="More" items={items} />
        ) : null}
        {inPanel ? (
          <IconButton label={`Close ${table.tableName}`} onClick={onDineIn} disabled={busy}>
            <Icon icon={X} size="sm" />
          </IconButton>
        ) : null}
      </Inline>
      <ConfirmDialog
        open={confirming}
        title={`Cancel the bill for ${table.tableName}?`}
        message="Its items are removed and the stock kept for them is released."
        confirmLabel="Cancel bill"
        cancelLabel="Keep bill"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onCancelBill();
        }}
      />
    </Inline>
  );
}
