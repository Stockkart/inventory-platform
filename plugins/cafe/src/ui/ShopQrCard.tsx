import { useState } from 'react';
import { Printer, Store } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useNotify } from '@inventory-platform/session';
import {
  Badge,
  Box,
  Button,
  Card,
  ConfirmDialog,
  DotsMenu,
  Icon,
  Text,
  cn,
  productChrome,
} from '@inventory-platform/ui-kit';
import { printTableQrs } from '../lib/printTableQrs';
import {
  useCafeShopQrQuery,
  useRegenerateShopQrMutation,
  useUpdateCafeTableMutation,
} from '../queries/tables';

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

/**
 * The shop's one QR without a table (cafe Shop QR): guests scan it at the counter or the door,
 * order and get a token; staff assign a table from Dine In if they sit down.
 */
export function ShopQrCard() {
  const notify = useNotify;
  const shopQr = useCafeShopQrQuery();
  const update = useUpdateCafeTableMutation();
  const regenerate = useRegenerateShopQrMutation();
  const [confirming, setConfirming] = useState(false);
  const qr = shopQr.data;
  if (!qr) return null;

  const run = (action: Promise<unknown>, done: string) =>
    action.then(
      () => notify.success(done),
      (error: unknown) => notify.error(errorText(error)),
    );

  return (
    <Card
      role="group"
      aria-label="Shop QR"
      className={cn(productChrome.cafeShopQrCard, !qr.active && productChrome.cafeShopQrOff)}
    >
      <Box className={productChrome.cafeShopQrCode} aria-hidden>
        <QRCodeSVG value={qr.orderUrl} size={84} level="M" />
      </Box>
      <Box className={productChrome.cafeShopQrText}>
        <Box className={productChrome.cafeShopQrTitle}>
          <Icon icon={Store} size="sm" aria-hidden />
          <Text as="span" weight="semibold">
            Shop QR
          </Text>
          <Badge variant={qr.active ? 'success' : 'neutral'}>
            {qr.active ? 'Taking phone orders' : 'Phone orders stopped'}
          </Badge>
        </Box>
        <Text variant="caption" color="secondary">
          For the counter or the door. Guests order without a table and get a token; give them a
          table later from Dine In.
        </Text>
      </Box>
      <Box className={productChrome.cafeShopQrActions}>
        <Button
          size="sm"
          variant="outline"
          leftIcon={<Icon icon={Printer} size="sm" aria-hidden />}
          aria-label="Print the Shop QR"
          onClick={() => {
            try {
              printTableQrs([qr], null);
            } catch (error) {
              notify.error(errorText(error));
            }
          }}
        >
          Print
        </Button>
        <DotsMenu
          label="More for the Shop QR"
          items={[
            {
              id: 'orders',
              label: qr.active ? 'Stop phone orders' : 'Take phone orders',
              onSelect: () =>
                void run(
                  update.mutateAsync({ tableId: qr.id, input: { active: !qr.active } }),
                  qr.active ? 'Shop QR: phone orders stopped' : 'Shop QR: taking phone orders',
                ),
            },
            { id: 'qr', label: 'New QR code', onSelect: () => setConfirming(true) },
          ]}
        />
      </Box>
      <ConfirmDialog
        open={confirming}
        title="Make a new QR code?"
        message="The Shop QR printed now stops working. Print the new one and replace it."
        confirmLabel="Make new code"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          void run(regenerate.mutateAsync(undefined), 'New QR code ready. Print it.');
          setConfirming(false);
        }}
      />
    </Card>
  );
}
