import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Badge,
  Box,
  Button,
  CenteredLoader,
  FormField,
  Inline,
  Input,
  Stack,
  Text,
} from '@inventory-platform/ui-kit';
import { cafeGuestApi, GuestApiError } from '../api/cafe-guest.api';
import {
  clearSessionSecret,
  readGuestProfile,
  readSessionSecret,
  saveGuestProfile,
  saveSessionSecret,
} from '../lib/guestStorage';
import { STATUS_LABEL, rupees } from '../lib/tableOrderView';
import type { GuestMenu, GuestMenuItem, GuestOrder } from '../types/guest';

export function meta() {
  return [{ title: 'Order from your table' }, { name: 'robots', content: 'noindex' }];
}

const ORDERS_POLL_MS = 5000;

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

/** The page a guest opens by scanning a table's QR code. No login; every price and total is the server's. */
export function TableOrderPage() {
  const { qrToken = '' } = useParams();
  const queryClient = useQueryClient();
  const [secret, setSecret] = useState<string | null>(() => readSessionSecret(qrToken));
  const [profile, setProfile] = useState(readGuestProfile);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [notice, setNotice] = useState<string | null>(null);
  // One key per order attempt: a retry after a lost response sends the same key, so it cannot double-order.
  const attemptKey = useRef<string | null>(null);

  const menu = useQuery({
    queryKey: ['cafe-guest-menu', qrToken],
    queryFn: () => cafeGuestApi.menu(qrToken),
    retry: false,
  });

  const orders = useQuery({
    queryKey: ['cafe-guest-orders', secret],
    queryFn: () => cafeGuestApi.orders(secret as string),
    enabled: secret !== null,
    refetchInterval: ORDERS_POLL_MS,
    retry: false,
  });

  useEffect(() => {
    // 410: the cashier closed the session. Forget it; the next order opens a new one.
    if (orders.error instanceof GuestApiError && orders.error.status === 410) {
      clearSessionSecret(qrToken);
      setSecret(null);
      setNotice('Your table session has ended. You can order again.');
      // `tableTaken` was read while this phone held the table.
      void queryClient.invalidateQueries({ queryKey: ['cafe-guest-menu', qrToken] });
    }
  }, [orders.error, qrToken, queryClient]);

  const place = useMutation({
    mutationFn: async () => {
      const key = (attemptKey.current ??= crypto.randomUUID());
      const input = {
        name: profile.name.trim(),
        phone: profile.phone.trim(),
        lines: Object.entries(cart)
          .filter(([, quantity]) => quantity > 0)
          .map(([sellableRef, quantity]) => ({ sellableRef, quantity })),
      };
      return secret
        ? cafeGuestApi.reorder(secret, input, key)
        : cafeGuestApi.firstOrder(qrToken, input, key);
    },
    onSuccess: (order) => {
      attemptKey.current = null;
      saveGuestProfile(profile);
      if (order.groupSecret) {
        saveSessionSecret(qrToken, order.groupSecret);
        setSecret(order.groupSecret);
      }
      setCart({});
      setNotice(`Order #${order.orderNo} placed.`);
      void queryClient.invalidateQueries({ queryKey: ['cafe-guest-orders'] });
    },
    onError: (error) => {
      if (error instanceof GuestApiError && error.status === 410) {
        clearSessionSecret(qrToken);
        setSecret(null);
        attemptKey.current = null;
        void queryClient.invalidateQueries({ queryKey: ['cafe-guest-menu', qrToken] });
      }
    },
  });

  const claim = useMutation({
    mutationFn: (orderId: string) => cafeGuestApi.paidClaim(secret as string, orderId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cafe-guest-orders'] }),
  });

  if (menu.isPending) return <CenteredLoader />;
  if (menu.isError || !menu.data) {
    return (
      <Stack gap="md">
        <Alert variant="warning">
          This table is not taking orders right now. Please ask the staff.
        </Alert>
      </Stack>
    );
  }

  const data: GuestMenu = menu.data;
  const picked = Object.values(cart).reduce((sum, q) => sum + q, 0);
  const canOrder = picked > 0 && profile.name.trim().length > 0 && profile.phone.trim().length > 0;
  const setQuantity = (ref: string, delta: number) => {
    attemptKey.current = null;
    setCart((c) => ({ ...c, [ref]: Math.max(0, Math.min(20, (c[ref] ?? 0) + delta)) }));
  };

  return (
    <Stack gap="lg">
      <Stack gap="xs">
        <Text as="h1" variant="heading2">
          {data.shopName}
        </Text>
        <Text variant="caption">
          {data.tableName} ·{' '}
          {data.pricesIncludeGst ? 'Prices include GST' : 'GST is added to these prices'}
        </Text>
      </Stack>

      {notice ? <Alert variant="success">{notice}</Alert> : null}
      {data.tableTaken && secret === null ? (
        <Alert variant="warning">This table is already taken. Please ask the staff.</Alert>
      ) : null}

      {(orders.data ?? []).length ? (
        <Stack gap="sm" as="section" aria-label="Your orders">
          <Text as="h2" variant="title">
            Your orders
          </Text>
          {(orders.data ?? []).map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              menu={data}
              claiming={claim.isPending}
              claimFailed={claim.isError && claim.variables === order.id}
              onPaid={() => claim.mutate(order.id)}
            />
          ))}
        </Stack>
      ) : null}

      <Stack gap="sm" as="section" aria-label="Menu">
        {data.sections.map((section) => (
          <Stack key={section.title} gap="sm">
            <Text as="h2" variant="title">
              {section.title}
            </Text>
            {section.items.map((item) => (
              <MenuRow key={item.sellableRef} item={item} cart={cart} onChange={setQuantity} />
            ))}
          </Stack>
        ))}
      </Stack>

      <Stack gap="sm" as="section" aria-label="Your details">
        <FormField label="Your name" htmlFor="guest-name" required>
          <Input
            id="guest-name"
            value={profile.name}
            maxLength={60}
            onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
          />
        </FormField>
        <FormField label="Phone number" htmlFor="guest-phone" required>
          <Input
            id="guest-phone"
            type="tel"
            inputMode="tel"
            value={profile.phone}
            maxLength={15}
            onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
          />
        </FormField>
        {place.isError ? <Alert variant="danger">{messageOf(place.error)}</Alert> : null}
        <Button
          fullWidth
          loading={place.isPending}
          disabled={!canOrder}
          onClick={() => place.mutate()}
        >
          {picked > 0 ? `Place order (${picked} items)` : 'Pick something to order'}
        </Button>
        <Text variant="caption">
          The total is shown once your order is placed. The cafe confirms it and prints the kitchen
          ticket.
        </Text>
      </Stack>
    </Stack>
  );
}

interface MenuRowProps {
  item: GuestMenuItem;
  cart: Record<string, number>;
  onChange: (ref: string, delta: number) => void;
}

function MenuRow({ item, cart, onChange }: MenuRowProps) {
  const choices = item.portions?.length
    ? item.portions.map((p) => ({
        ref: `${item.sellableRef}@${p.id}`,
        label: `${item.name} · ${p.name}`,
        price: p.price,
      }))
    : [{ ref: item.sellableRef, label: item.name, price: item.price ?? 0 }];
  return (
    <Stack gap="xs">
      {choices.map((choice) => (
        <Inline key={choice.ref} gap="sm" justify="between">
          <Stack gap="xs">
            <Text>{choice.label}</Text>
            <Text variant="caption">{item.soldOut ? 'Sold out' : rupees(choice.price)}</Text>
          </Stack>
          {item.soldOut ? null : (
            <Inline gap="xs">
              <Button
                size="lg"
                variant="outline"
                aria-label={`Remove one ${choice.label}`}
                disabled={!cart[choice.ref]}
                onClick={() => onChange(choice.ref, -1)}
              >
                −
              </Button>
              <Text aria-label={`${choice.label} quantity`}>{cart[choice.ref] ?? 0}</Text>
              <Button
                size="lg"
                variant="outline"
                aria-label={`Add one ${choice.label}`}
                onClick={() => onChange(choice.ref, 1)}
              >
                +
              </Button>
            </Inline>
          )}
        </Inline>
      ))}
    </Stack>
  );
}

interface OrderCardProps {
  order: GuestOrder;
  menu: GuestMenu;
  claiming: boolean;
  claimFailed: boolean;
  onPaid: () => void;
}

function OrderCard({ order, menu, claiming, claimFailed, onPaid }: OrderCardProps) {
  const owes = order.balance > 0 && order.status !== 'REJECTED';
  const showUpi = owes && Boolean(menu.upiId || menu.upiQrImageUrl);
  return (
    <Box as="article" aria-label={`Order ${order.orderNo}`}>
      <Stack gap="xs">
        <Inline gap="sm" justify="between">
          <Text weight="semibold">Order #{order.orderNo}</Text>
          <Badge variant={order.status === 'REJECTED' ? 'danger' : 'info'}>
            {STATUS_LABEL[order.status]}
          </Badge>
        </Inline>
        {order.lines.map((line, index) => (
          <Text key={index} variant="caption">
            {line.quantity} × {line.name} · {rupees(line.lineTotal)}
          </Text>
        ))}
        <Text>Total {rupees(order.amount)}</Text>
        {order.paid > 0 ? <Text variant="caption">Paid {rupees(order.paid)}</Text> : null}
        {order.soldOut && order.status !== 'REJECTED' ? (
          <Alert variant="warning">
            An item sold out after you paid. The cashier will refund {rupees(order.paid)}.
          </Alert>
        ) : null}
        {owes ? <Text weight="semibold">Pay {rupees(order.payAmount)} for this order</Text> : null}
        {order.status !== 'REJECTED' && !owes && order.balance < 0 ? (
          <Text weight="semibold">Return {rupees(-order.balance)}</Text>
        ) : null}
        {order.status !== 'REJECTED' && !owes && order.balance === 0 ? (
          <Text weight="semibold">Settled</Text>
        ) : null}
        {order.status === 'REJECTED' && order.paid > 0 ? (
          <Text variant="caption">Ask the staff for your {rupees(order.paid)} back.</Text>
        ) : null}
        {showUpi ? (
          <Stack gap="xs">
            {menu.upiId ? <Text>Pay by UPI to {menu.upiId}</Text> : null}
            {menu.upiQrImageUrl ? (
              <img src={menu.upiQrImageUrl} alt="Shop UPI scanner" width={200} height={200} />
            ) : null}
            {order.status === 'AWAITING_PAYMENT' ? (
              <Button variant="outline" loading={claiming} onClick={onPaid}>
                I have paid
              </Button>
            ) : null}
            {claimFailed ? (
              <Alert variant="danger">
                We could not tell the cafe you paid. Check your connection and tap again.
              </Alert>
            ) : null}
          </Stack>
        ) : null}
        {order.status === 'CUSTOMER_SAYS_PAID' ? (
          <Text variant="caption">Thanks. The cafe is checking your payment.</Text>
        ) : null}
      </Stack>
    </Box>
  );
}
