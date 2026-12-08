import { Text, productChrome } from '@inventory-platform/ui-kit';
import { useHsnGstRatesQuery } from '../queries/hooks';

interface HsnCheckHintProps {
  hsn: string | null | undefined;
  /** For the HSN box's `aria-describedby`. */
  id?: string;
  /** The smaller text of the stock-in grid. */
  dense?: boolean;
}

/**
 * A line under an HSN box saying whether the server finds the code in the official GST HSN
 * list: an error when it does not (the API will refuse to save it), wrapped rather than cut in a
 * narrow cell; the official description when it does, cut to one line with the full text on
 * hover. Nothing while the HSN is short or the answer is on its way. The answer is
 * `useHsnGstRatesQuery`, cached per code, so it shares one request with `HsnGstRateSelect`.
 */
export function HsnCheckHint({ hsn, id, dense = false }: HsnCheckHintProps) {
  const { data } = useHsnGstRatesQuery(hsn ?? undefined);
  const variant = dense ? 'micro' : 'caption';

  if (data?.known === false) {
    return (
      <Text
        as="p"
        id={id}
        role="alert"
        variant={variant}
        color="danger"
        className={productChrome.hsnCheckHint}
        title={`HSN ${data.hsn} is not in the GST HSN list, so it cannot be saved. Check the code.`}
      >
        Not in GST HSN list
      </Text>
    );
  }
  if (data?.known && data.description) {
    return (
      <Text
        as="p"
        id={id}
        variant={variant}
        color="muted"
        truncate
        className={productChrome.hsnCheckHint}
        title={data.description}
      >
        {data.description}
      </Text>
    );
  }
  return null;
}
