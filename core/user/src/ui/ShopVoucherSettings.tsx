import { useState } from 'react';
import { useNotify } from '@inventory-platform/session';
import {
  Alert,
  Box,
  Button,
  CenteredLoader,
  FormField,
  Inline,
  Input,
  Stack,
  Switch,
  Text,
  cn,
  surfaceChrome,
} from '@inventory-platform/ui-kit';
import { voucherApi } from '../api/voucher.api';
import { useShopVoucherMutation, useShopVouchersQuery } from '../queries/hooks';
import type { NewShopVoucher, ShopVoucher } from '../model/voucher.types';

/** The Vouchers profile tab shows only where the API says the viewer can manage them. */
export function useVouchersTabVisible(): boolean {
  return useShopVouchersQuery().data?.manageable === true;
}

/** The owner's vouchers: make one, switch it off, delete it while unused. */
export function ShopVoucherSettings() {
  const vouchers = useShopVouchersQuery();

  if (vouchers.isPending) return <CenteredLoader />;
  if (vouchers.isError) return <Alert variant="danger">{vouchers.error.message}</Alert>;
  if (!vouchers.data.manageable) {
    return (
      <Alert variant="info">
        Vouchers are for the owner of a cafe with table QR ordering switched on.
      </Alert>
    );
  }
  if (!vouchers.data.available) {
    return (
      <Alert variant="info">
        Vouchers are part of the CRM + Loyalty add-on and the Enterprise Plus plan.
      </Alert>
    );
  }

  return (
    <Box className={cn(surfaceChrome.profileCard, surfaceChrome.profileCardNarrow)}>
      <Box className={surfaceChrome.profileBody}>
        <Stack gap="md">
          <Text as="h2" className={surfaceChrome.profileSectionLabel}>
            Vouchers
          </Text>
          <Text color="secondary">
            Customers apply a voucher themselves when they order from the table QR. It lowers what
            they pay and its GST.
          </Text>
          {vouchers.data.vouchers.map((voucher) => (
            <VoucherRow key={voucher.code} voucher={voucher} />
          ))}
          <NewVoucherForm />
        </Stack>
      </Box>
    </Box>
  );
}

function summary(v: ShopVoucher) {
  return [
    v.percent ? `${v.value}% off` : `₹${v.value} off`,
    v.maxDiscount ? `up to ₹${v.maxDiscount}` : null,
    v.minimumBill ? `on bills from ₹${v.minimumBill}` : null,
    v.endsOn ? `until ${v.endsOn}` : null,
    `used ${v.usedCount}`,
    v.usesLeft != null ? `${v.usesLeft} left` : null,
    v.active && !v.running ? 'not running now' : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

function VoucherRow({ voucher }: { voucher: ShopVoucher }) {
  const setActive = useShopVoucherMutation((active: boolean) =>
    voucherApi.setActive(voucher.code, active),
  );
  const remove = useShopVoucherMutation((code: string) => voucherApi.remove(code));
  const onError = (error: Error) => useNotify.error(error.message);

  return (
    <Stack gap="xs">
      <Text weight="semibold">{voucher.code}</Text>
      <Text color="secondary">{summary(voucher)}</Text>
      <Inline gap="sm" align="center">
        <Switch
          label={`${voucher.code} is on`}
          checked={voucher.active}
          disabled={setActive.isPending}
          onChange={(event) => setActive.mutate(event.target.checked, { onError })}
        />
        {voucher.usedCount === 0 ? (
          <Button
            variant="ghost"
            disabled={remove.isPending}
            onClick={() => remove.mutate(voucher.code, { onError })}
          >
            {`Delete ${voucher.code}`}
          </Button>
        ) : null}
      </Inline>
    </Stack>
  );
}

const EMPTY = {
  code: '',
  value: '',
  maxDiscount: '',
  minimumBill: '',
  startsOn: '',
  endsOn: '',
  totalUses: '',
  usesPerCustomer: '1',
  offerText: '',
};

type Field = keyof typeof EMPTY;

function NewVoucherForm() {
  const [typed, setTyped] = useState(EMPTY);
  const [percent, setPercent] = useState(false);
  const [shown, setShown] = useState(true);
  const create = useShopVoucherMutation((data: NewShopVoucher) => voucherApi.create(data));

  const field = (key: Field, label: string, type = 'text') => (
    <FormField label={label} htmlFor={`voucher-${key}`}>
      <Input
        id={`voucher-${key}`}
        type={type}
        value={typed[key]}
        onChange={(event) => setTyped({ ...typed, [key]: event.target.value })}
      />
    </FormField>
  );

  const save = () => {
    const number = (key: Field) => (typed[key].trim() ? Number(typed[key]) : undefined);
    const text = (key: Field) => typed[key].trim() || undefined;
    create.mutate(
      {
        code: typed.code.trim(),
        percent,
        value: Number(typed.value),
        maxDiscount: percent ? number('maxDiscount') : undefined,
        minimumBill: number('minimumBill'),
        startsOn: text('startsOn'),
        endsOn: text('endsOn'),
        totalUses: number('totalUses'),
        usesPerCustomer: number('usesPerCustomer'),
        offerText: text('offerText'),
        showToCustomers: shown,
      },
      {
        onSuccess: () => {
          setTyped(EMPTY);
          useNotify.success('Voucher made');
        },
        onError: (error) => useNotify.error(error.message),
      },
    );
  };

  return (
    <Stack gap="sm">
      {field('code', 'Code')}
      <Switch
        label="Percentage off"
        checked={percent}
        onChange={(event) => setPercent(event.target.checked)}
      />
      {field('value', percent ? 'Percent off' : 'Amount off (₹)', 'number')}
      {percent ? field('maxDiscount', 'At most (₹)', 'number') : null}
      {field('minimumBill', 'Minimum bill (₹)', 'number')}
      {field('startsOn', 'Starts on', 'date')}
      {field('endsOn', 'Ends on', 'date')}
      {field('totalUses', 'Total uses (empty for no limit)', 'number')}
      {field('usesPerCustomer', 'Uses per customer (empty for no limit)', 'number')}
      {field('offerText', 'Offer text customers see')}
      <Switch
        label="Show to customers"
        checked={shown}
        onChange={(event) => setShown(event.target.checked)}
      />
      <Button disabled={create.isPending || !typed.code.trim() || !typed.value} onClick={save}>
        Make voucher
      </Button>
    </Stack>
  );
}
