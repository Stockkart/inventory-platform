import { Badge, Box, Text, productChrome } from '@inventory-platform/ui-kit';
import { payAmountText } from '../lib/paySheet';

export interface OrderLine {
  key: string;
  quantity: number;
  name: string;
  /** Extras and the kitchen note, small under the name. */
  detail?: string;
  /** "Not sent" and the like; empty for a line that needs no word. */
  mark?: string;
  amount: number;
}

/**
 * A guest's dishes as the Pay and Items dialogs both list them: the quantity in its own column,
 * the dish with its extras and note, a mark when the kitchen still has to get it, the amount.
 */
export function OrderLineList({ lines, label }: { lines: OrderLine[]; label: string }) {
  return (
    <Box as="ul" aria-label={label} className={productChrome.cafeLineList}>
      {lines.map((line) => (
        <Box as="li" key={line.key} className={productChrome.cafeLineRow}>
          <Text as="span" weight="semibold" className={productChrome.cafeLineQty}>
            {line.quantity}
          </Text>
          <Box className={productChrome.cafeLineName}>
            <Text as="span">{line.name}</Text>
            {line.mark ? <Badge variant="warning">{line.mark}</Badge> : null}
            {line.detail ? (
              <Text
                as="span"
                variant="caption"
                color="secondary"
                className={productChrome.cafeLineDetail}
              >
                {line.detail}
              </Text>
            ) : null}
          </Box>
          <Text as="span" className={productChrome.cafeLineAmount}>
            {payAmountText(line.amount)}
          </Text>
        </Box>
      ))}
    </Box>
  );
}
