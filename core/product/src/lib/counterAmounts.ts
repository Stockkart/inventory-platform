import type { QrPrepaidFields } from '../model/types';

/** Picks which API amounts the counter shows; the API does the sums. */
export function counterAmounts(
  data: (QrPrepaidFields & { grandTotal: number }) | null | undefined,
): { hasPrepaid: boolean; toCollect: number; toReturn: number } {
  const hasPrepaid = data?.prepaidAmount != null;
  const toCollect = hasPrepaid ? data?.amountToCollect ?? 0 : data?.grandTotal ?? 0;
  return { hasPrepaid, toCollect, toReturn: hasPrepaid ? data?.amountToReturn ?? 0 : 0 };
}
