import { useQuery } from '@tanstack/react-query';
import { cartApi } from '@inventory-platform/product';
import {
  Alert,
  Badge,
  Box,
  Button,
  CenteredLoader,
  Inline,
  Modal,
  Stack,
  Text,
  productChrome,
} from '@inventory-platform/ui-kit';
import { rupees } from '../lib/tableOrderView';
import type { TableOrder } from '../types/tableOrders';

/** A button in the dialog's footer; the card hands over its own handlers. */
export interface BillViewAction {
  id: string;
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  variant?: 'outline';
}

interface BillViewDialogProps {
  title: string;
  /** A line under the title: when the guest came. */
  note?: string;
  /** The card's Food and Bill words, so the dialog says where the food and the money are (G5). */
  status?: { food: string; bill: string };
  /** The table's shared bill, null without one. */
  purchaseId: string | null;
  /** Orders not yet on the bill. */
  waiting: TableOrder[];
  /** Paid orders billed on their own, when there is no shared bill. */
  sent: TableOrder[];
  /** What to do next, left to right; the last one is the guest's main action. */
  actions?: BillViewAction[];
  onClose: () => void;
}

/**
 * What a guest has ordered, which dishes the kitchen has not got yet, the total, and the next
 * steps (cafe-dine-in-ux, Part A follow-up).
 */
export function BillViewDialog({
  title,
  note,
  status,
  purchaseId,
  waiting,
  sent,
  actions = [],
  onClose,
}: BillViewDialogProps) {
  const bill = useQuery({
    queryKey: ['cafe', 'table-bill', purchaseId],
    queryFn: () => cartApi.get(purchaseId ?? ''),
    enabled: purchaseId !== null,
    // Sell changes the bill without telling this screen.
    gcTime: 0,
  });
  const billed = (bill.data?.items ?? []).map((item, index) => {
    const kitchen = item.kotSentQuantity ?? 0;
    const ordered = item.baseQuantity ?? item.quantity;
    return {
      key: `bill-${index}`,
      name: item.name,
      note: item.note,
      quantity: item.quantity,
      total: item.totalAmount,
      // Only what still has to go to the kitchen is marked; a sent line needs no word.
      mark:
        kitchen > ordered
          ? 'Cancelled, not sent'
          : kitchen === ordered && kitchen > 0
          ? ''
          : kitchen > 0
          ? `${ordered - kitchen} not sent`
          : 'Not sent',
    };
  });
  const fromOrders = (orders: TableOrder[], mark: string) =>
    orders.flatMap((order) =>
      (order.lines ?? []).map((line, index) => ({
        key: `${order.id}-${index}`,
        name: line.name,
        note: line.note,
        quantity: line.quantity,
        total: line.lineTotal,
        mark,
      })),
    );
  const lines = [...billed, ...fromOrders(sent, ''), ...fromOrders(waiting, 'Not sent')];
  const loading = purchaseId !== null && bill.isPending;
  // The bill's own total (it carries tax and charges), and the orders that are not on it.
  const total =
    (bill.data?.grandTotal ?? 0) + [...sent, ...waiting].reduce((sum, o) => sum + o.amount, 0);

  return (
    <Modal open onClose={onClose} size="sm">
      <Modal.Header title={title} onClose={onClose} />
      <Modal.Body>
        <Stack gap="sm">
          {note ? (
            <Text variant="caption" color="secondary">
              {note}
            </Text>
          ) : null}
          {status ? (
            <Stack gap="none">
              <Text>
                <Text as="span" color="secondary">
                  Food:
                </Text>{' '}
                <Text as="span" weight="semibold">
                  {status.food}
                </Text>
              </Text>
              <Text>
                <Text as="span" color="secondary">
                  Bill:
                </Text>{' '}
                <Text as="span" weight="semibold">
                  {status.bill}
                </Text>
              </Text>
            </Stack>
          ) : null}
          {loading ? <CenteredLoader /> : null}
          {bill.isError ? <Alert variant="danger">{bill.error.message}</Alert> : null}
          {!loading && !bill.isError && !lines.length ? <Text>Nothing ordered yet.</Text> : null}
          {lines.length ? (
            <>
              <Box
                as="ul"
                aria-label="Ordered"
                className={`${productChrome.cafeOrderLines} ${productChrome.cafePayLines}`}
              >
                {lines.map((line) => (
                  <Inline as="li" key={line.key} gap="sm" justify="between" align="start">
                    <Inline gap="xs" flexWrap>
                      <Text>
                        {line.quantity} × {line.name}
                        {line.note ? ` (${line.note})` : ''}
                      </Text>
                      {line.mark ? <Badge variant="warning">{line.mark}</Badge> : null}
                    </Inline>
                    <Text className={productChrome.nowrap}>{rupees(line.total)}</Text>
                  </Inline>
                ))}
              </Box>
              <Box className={productChrome.cafeOrderTotals}>
                <Text weight="semibold">Total</Text>
                <Text weight="bold">{rupees(total)}</Text>
              </Box>
            </>
          ) : null}
        </Stack>
      </Modal.Body>
      {actions.length ? (
        <Modal.Footer>
          <Box className={productChrome.cafeItemsActions}>
            {actions.map((action) => (
              <Button
                key={action.id}
                variant={action.variant}
                disabled={action.disabled}
                onClick={action.onSelect}
              >
                {action.label}
              </Button>
            ))}
          </Box>
        </Modal.Footer>
      ) : null}
    </Modal>
  );
}
