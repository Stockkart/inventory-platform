import { useQuery } from '@tanstack/react-query';
import { cartApi } from '@inventory-platform/product';
import {
  Alert,
  Box,
  CenteredLoader,
  Inline,
  Modal,
  Stack,
  Text,
  productChrome,
} from '@inventory-platform/ui-kit';
import { rupees } from '../lib/tableOrderView';
import type { TableOrder } from '../types/tableOrders';

interface BillViewDialogProps {
  title: string;
  /** The table's shared bill, null without one. */
  purchaseId: string | null;
  /** Orders not yet on the bill. */
  waiting: TableOrder[];
  /** Paid orders billed on their own, when there is no shared bill. */
  sent: TableOrder[];
  onClose: () => void;
}

/** What a table has ordered, and how far each dish has got. */
export function BillViewDialog({ title, purchaseId, waiting, sent, onClose }: BillViewDialogProps) {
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
      state:
        kitchen > ordered
          ? 'Cancelled, not sent'
          : kitchen === ordered && kitchen > 0
          ? 'Sent to kitchen'
          : 'Not sent yet',
    };
  });
  const fromOrders = (orders: TableOrder[], state: string) =>
    orders.flatMap((order) =>
      (order.lines ?? []).map((line, index) => ({
        key: `${order.id}-${index}`,
        name: line.name,
        note: line.note,
        quantity: line.quantity,
        total: line.lineTotal,
        state,
      })),
    );
  const lines = [
    ...billed,
    ...fromOrders(sent, 'Sent to kitchen'),
    ...fromOrders(waiting, 'Waiting for you'),
  ];
  const loading = purchaseId !== null && bill.isPending;

  return (
    <Modal open onClose={onClose} size="sm">
      <Modal.Header title={title} onClose={onClose} />
      <Modal.Body>
        <Stack gap="sm">
          {loading ? <CenteredLoader /> : null}
          {bill.isError ? <Alert variant="danger">{bill.error.message}</Alert> : null}
          {!loading && !bill.isError && !lines.length ? <Text>Nothing ordered yet.</Text> : null}
          {lines.length ? (
            <Box as="ul" aria-label="Ordered" className={productChrome.cafeOrderLines}>
              {lines.map((line) => (
                <Inline as="li" key={line.key} gap="sm" justify="between">
                  <Stack gap="none">
                    <Text>
                      {line.quantity} × {line.name}
                      {line.note ? ` (${line.note})` : ''}
                    </Text>
                    <Text variant="caption" color="secondary">
                      {line.state}
                    </Text>
                  </Stack>
                  <Text className={productChrome.nowrap}>{rupees(line.total)}</Text>
                </Inline>
              ))}
            </Box>
          ) : null}
        </Stack>
      </Modal.Body>
    </Modal>
  );
}
