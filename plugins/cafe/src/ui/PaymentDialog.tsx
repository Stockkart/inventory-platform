import { useEffect, useState } from 'react';
import { CashReceivedField, parseCashReceived } from '@inventory-platform/product/cash';
import { Button, FormField, Input, Modal, Select, Stack, Text } from '@inventory-platform/ui-kit';
import { MODE_LABEL, rupees } from '../lib/tableOrderView';
import type { PaymentMode, TableOrder, TableOrderPayInput } from '../types/tableOrders';

type OnlineMode = Exclude<PaymentMode, 'CASH'>;
type PayChoice = PaymentMode | `CASH+${OnlineMode}`;

const CHOICES: { value: PayChoice; label: string }[] = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'CARD', label: 'Card' },
  { value: 'BANK', label: 'Bank transfer' },
  { value: 'CASH+UPI', label: 'Cash + UPI' },
  { value: 'CASH+CARD', label: 'Cash + Card' },
  { value: 'CASH+BANK', label: 'Cash + Bank transfer' },
];

const modesOf = (choice: PayChoice): PaymentMode[] => choice.split('+') as PaymentMode[];

function parseAmount(raw: string): number {
  const n = Number(raw.replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : NaN;
}

interface PaymentDialogProps {
  order: TableOrder;
  pending: boolean;
  onClose: () => void;
  onSubmit: (input: TableOrderPayInput) => void;
}

/**
 * Add payment: one way of paying, or cash plus one online way, saved together. A single payment
 * starts with what the order still owes. For cash, "Customer paid" is optional: the cashier types
 * what was handed over and the API works out the change. No sums happen here.
 */
export function PaymentDialog({ order, pending, onClose, onSubmit }: PaymentDialogProps) {
  const due = order.balance > 0 ? String(order.balance) : '';
  const [choice, setChoice] = useState<PayChoice>('CASH');
  const modes = modesOf(choice);
  const [amounts, setAmounts] = useState<string[]>([due]);
  const [cashReceived, setCashReceived] = useState('');

  const pick = (next: PayChoice) => {
    setChoice(next);
    setAmounts(modesOf(next).length === 1 ? [due] : ['', '']);
  };
  const setAmount = (index: number, value: string) =>
    setAmounts((current) => current.map((v, i) => (i === index ? value : v)));

  const cashIndex = modes.indexOf('CASH');
  const cashAmount = cashIndex >= 0 ? parseAmount(amounts[cashIndex] ?? '') : 0;
  // What was typed for the cash belongs to the cash on screen: clear it when that changes.
  useEffect(() => {
    setCashReceived('');
  }, [choice, cashAmount]);

  const values = amounts.map(parseAmount);
  const receivedInput =
    cashReceived.trim() === '' || cashAmount <= 0 ? null : parseCashReceived(cashReceived);
  const received = receivedInput?.kind === 'amount' ? receivedInput.amount : 0;
  const ready =
    values.length === modes.length &&
    values.every((v) => v > 0) &&
    receivedInput?.kind !== 'invalid';

  return (
    <Modal open onClose={onClose} size="sm">
      <Modal.Header title="Add payment" onClose={onClose} />
      <Modal.Body>
        <Stack gap="md">
          <Text variant="caption">
            Total {rupees(order.amount)} · Paid {rupees(order.paid)}
          </Text>
          <FormField label="How" htmlFor="order-pay-how">
            <Select
              id="order-pay-how"
              value={choice}
              options={CHOICES}
              onChange={(e) => pick(e.target.value as PayChoice)}
            />
          </FormField>
          {modes.map((mode, index) => (
            <FormField
              key={`${choice}-${mode}`}
              label={modes.length === 1 ? 'Amount' : `${MODE_LABEL[mode]} amount`}
              htmlFor={`order-pay-amount-${index}`}
              required
            >
              <Input
                id={`order-pay-amount-${index}`}
                type="text"
                inputMode="decimal"
                value={amounts[index] ?? ''}
                onChange={(e) => setAmount(index, e.target.value)}
              />
            </FormField>
          ))}
          {cashAmount > 0 ? (
            <CashReceivedField
              cashDue={cashAmount}
              value={cashReceived}
              onChange={setCashReceived}
              disabled={pending}
            />
          ) : null}
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          loading={pending}
          disabled={!ready}
          onClick={() =>
            onSubmit({
              legs: modes.map((mode, index) => ({ mode, amount: values[index] })),
              ...(cashAmount > 0 && received > 0 ? { cashReceived: received } : {}),
            })
          }
        >
          Save
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
