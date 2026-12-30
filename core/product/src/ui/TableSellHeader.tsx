import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button, ConfirmDialog, Icon, Inline, Text } from '@inventory-platform/ui-kit';
import type { TableContext } from '../lib/tableSell';

export interface TableSellHeaderProps {
  table: TableContext;
  /** The table may get another customer's bill beside this one. */
  canAddBill: boolean;
  canCancel: boolean;
  onDineIn: () => void;
  onNewBill: () => void;
  /** Called once the cashier has confirmed. */
  onCancelBill: () => void;
  busy: boolean;
}

/** Names the cafe table that Sell is open for, and leads back to the Dine In grid. */
export function TableSellHeader({
  table,
  canAddBill,
  canCancel,
  onDineIn,
  onNewBill,
  onCancelBill,
  busy,
}: TableSellHeaderProps) {
  const [confirming, setConfirming] = useState(false);
  return (
    <Inline gap="sm" align="center" justify="between" flexWrap width="full">
      <Inline gap="sm" align="center" flexWrap>
        <Button type="button" variant="outline" size="sm" onClick={onDineIn} disabled={busy}>
          <Icon icon={ArrowLeft} size="sm" />
          Dine In
        </Button>
        <Text as="h2" variant="title">
          {table.tableName}
        </Text>
      </Inline>
      <Inline gap="sm" align="center" flexWrap>
        {canAddBill ? (
          <Button type="button" variant="outline" size="sm" onClick={onNewBill} disabled={busy}>
            New bill
          </Button>
        ) : null}
        {canCancel ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setConfirming(true)}
            disabled={busy}
          >
            Cancel bill
          </Button>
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
