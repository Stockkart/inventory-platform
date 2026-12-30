import { useMemo } from 'react';
import type {
  AmendVendorPurchaseInvoicePayload,
  ChargeGst,
  InventoryItem,
  VendorPurchaseInvoiceDetail,
} from '@inventory-platform/product/types';
import { AmendInvoiceHeaderForm } from './AmendInvoiceHeaderForm';
import { chargeGstLabel } from '../lib/chargeGst';
import { formatPurchaseScheme } from '../cardLayout/fieldResolvers';
import {
  Alert,
  Badge,
  Box,
  CenteredLoader,
  Grid,
  Inline,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  surfaceChrome,
} from '@inventory-platform/ui-kit';

function formatMoney(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return '—';
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(n);
}

/** A charge and, when it carried GST, how ("₹500.00 · At the items' rates"). */
function chargeWithGst(amount: number | null | undefined, gst: ChargeGst | null | undefined) {
  const money = formatMoney(amount);
  if (!amount || !gst || gst.mode === 'NONE') return money;
  return `${money} · ${chargeGstLabel(gst)}`;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

/**
 * A lot field that a vertical may keep in its extension instead of on the lot. Medical stores
 * batch and expiry there, so reading only the core field showed a dash for every medical bill.
 */
function lotField(
  inv: InventoryItem | null | undefined,
  key: 'batchNo' | 'expiryDate',
): string | null {
  if (!inv) return null;
  const core = inv[key];
  if (typeof core === 'string' && core.trim()) return core.trim();
  const ext = inv.verticalFields?.[key];
  if (typeof ext === 'string' && ext.trim()) return ext.trim();
  return null;
}

function formatCompactDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

function formatGst(item: InventoryItem | undefined): string {
  if (!item) return '—';
  const sgst = item.sgst?.trim();
  const cgst = item.cgst?.trim();
  if (!sgst && !cgst) return '—';
  return `SGST ${sgst || '0'} + CGST ${cgst || '0'}`;
}

function vendorDisplay(row: { vendorName?: string | null }): string {
  const n = row.vendorName?.trim();
  if (n) return n;
  return 'Unknown vendor';
}

export interface VendorInvoiceExpandedBodyProps {
  detail: VendorPurchaseInvoiceDetail;
  /** Correcting the header against the paper bill. Omitted where the caller cannot amend. */
  onAmend?: (payload: AmendVendorPurchaseInvoicePayload) => Promise<void>;
  amending?: boolean;
  inventoryById: Record<string, InventoryItem>;
  inventoryLoading: boolean;
  inventoryWarning?: string;
}

export function VendorInvoiceExpandedBody({
  detail,
  onAmend,
  amending,
  inventoryById,
  inventoryLoading,
  inventoryWarning,
}: VendorInvoiceExpandedBodyProps) {
  const totals = useMemo(
    () => [
      { label: 'Line subtotal', value: formatMoney(detail.lineSubTotal) },
      { label: 'Tax total', value: formatMoney(detail.taxTotal) },
      { label: 'Shipping', value: chargeWithGst(detail.shippingCharge, detail.shippingGst) },
      { label: 'Other charges', value: chargeWithGst(detail.otherCharges, detail.otherChargesGst) },
      ...((detail.chargesTax ?? 0) > 0
        ? [{ label: 'GST on charges', value: formatMoney(detail.chargesTax) }]
        : []),
      { label: 'Overall discount', value: formatMoney(detail.overallDiscount) },
      { label: 'Round off', value: formatMoney(detail.roundOff) },
      { label: 'Invoice total', value: formatMoney(detail.invoiceTotal) },
      { label: 'Recorded', value: formatDate(detail.createdAt) },
    ],
    [detail],
  );

  return (
    <Stack gap="md" padding="xs">
      <Inline
        justify="between"
        align="start"
        gap="md"
        padding="sm"
        className={surfaceChrome.borderBottom}
      >
        <Stack gap="xs">
          <Inline gap="sm" align="center">
            <Text variant="heading3" weight="bold">
              {detail.invoiceNo}
            </Text>
            {detail.synthetic ? <Badge variant="neutral">Auto invoice no.</Badge> : null}
          </Inline>
          <Text weight="semibold">{vendorDisplay(detail)}</Text>
          {detail.invoiceDate ? (
            <Text variant="caption" color="secondary">
              Dated {formatDate(detail.invoiceDate)}
            </Text>
          ) : null}
        </Stack>
        {detail.legacyLotId ? (
          <Text variant="caption" color="secondary" align="right">
            Legacy reference:{' '}
            <Text as="span" className={surfaceChrome.breakAllSm}>
              {detail.legacyLotId}
            </Text>
          </Text>
        ) : null}
      </Inline>

      {onAmend ? (
        <AmendInvoiceHeaderForm detail={detail} onAmend={onAmend} busy={amending} />
      ) : null}

      <Grid columns={3} gap="sm">
        {totals.map(({ label, value }) => (
          <Stack key={label} gap="xs" padding="sm" border rounded="md" bg="surface">
            <Text variant="caption" color="secondary" weight="semibold">
              {label}
            </Text>
            <Text weight="semibold">{value}</Text>
          </Stack>
        ))}
      </Grid>

      <Stack gap="sm">
        <Text
          variant="caption"
          color="secondary"
          weight="bold"
          className={surfaceChrome.sectionLabelMd}
        >
          Products on this invoice
        </Text>
        {inventoryLoading ? <CenteredLoader label="Loading inventory details…" size="sm" /> : null}
        {inventoryWarning ? <Alert variant="warning">{inventoryWarning}</Alert> : null}
        <Box border rounded="md" overflow="auto">
          <Table className={surfaceChrome.tableWideDense}>
            <TableHead>
              <TableRow>
                <TableHeaderCell>#</TableHeaderCell>
                <TableHeaderCell>Product</TableHeaderCell>
                <TableHeaderCell>Company</TableHeaderCell>
                <TableHeaderCell>Barcode</TableHeaderCell>
                <TableHeaderCell>Batch</TableHeaderCell>
                <TableHeaderCell>Expiry</TableHeaderCell>
                <TableHeaderCell>Qty</TableHeaderCell>
                <TableHeaderCell>Cost</TableHeaderCell>
                <TableHeaderCell>Scheme</TableHeaderCell>
                <TableHeaderCell>Discount</TableHeaderCell>
                <TableHeaderCell>MRP</TableHeaderCell>
                <TableHeaderCell>PTR</TableHeaderCell>
                <TableHeaderCell>GST</TableHeaderCell>
                <TableHeaderCell>Current stock</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(detail.lines ?? []).map((line) => {
                const inv =
                  line.inventoryId != null
                    ? inventoryById[line.inventoryId] ?? undefined
                    : undefined;
                return (
                  <TableRow key={`${line.lineIndex}-${line.inventoryId ?? ''}`}>
                    <TableCell className={surfaceChrome.lineIndexCell}>
                      {line.lineIndex + 1}
                    </TableCell>
                    <TableCell>{line.name}</TableCell>
                    <TableCell className={surfaceChrome.mutedCell}>
                      {inv?.companyName ?? '—'}
                    </TableCell>
                    <TableCell className={surfaceChrome.mutedCell}>
                      {line.barcode ?? inv?.barcode ?? '—'}
                    </TableCell>
                    <TableCell className={surfaceChrome.mutedCell}>
                      {lotField(inv, 'batchNo') ?? '—'}
                    </TableCell>
                    <TableCell className={surfaceChrome.mutedCell}>
                      {formatCompactDate(lotField(inv, 'expiryDate'))}
                    </TableCell>
                    <TableCell>{line.count ?? '—'}</TableCell>
                    <TableCell className={surfaceChrome.moneyCell}>
                      {formatMoney(line.costPrice ?? inv?.costPrice)}
                    </TableCell>
                    <TableCell>{(inv && formatPurchaseScheme(inv)) || '—'}</TableCell>
                    <TableCell>
                      {inv?.purchaseAdditionalDiscount ? `${inv.purchaseAdditionalDiscount}%` : '—'}
                    </TableCell>
                    <TableCell className={surfaceChrome.moneyCell}>
                      {formatMoney(inv?.maximumRetailPrice)}
                    </TableCell>
                    <TableCell className={surfaceChrome.moneyCell}>
                      {formatMoney(inv?.priceToRetail)}
                    </TableCell>
                    <TableCell className={surfaceChrome.mutedCell}>{formatGst(inv)}</TableCell>
                    <TableCell className={surfaceChrome.moneyCell}>
                      {inv?.currentCount ?? '—'}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Box>
      </Stack>
    </Stack>
  );
}
