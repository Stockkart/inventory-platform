import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { cartApi } from '@inventory-platform/product';
import { Box, Button, Modal, Stack, Text, productChrome } from '@inventory-platform/ui-kit';
import type { BillViewAction } from './BillViewDialog';
import { CaptainPickerPanes } from './CaptainPicker';

export interface GuestSheetProps {
  /** "T1 · Rahul". */
  title: string;
  /** The captain picker's title: "T1", or "T1 · Rahul" on a table with more than one guest. */
  captainTitle?: string;
  groupId: string;
  /** The guest's name as typed; '' when they gave none. */
  customerName: string;
  /** The open bill, to read the phone number from; null without one. */
  purchaseId: string | null;
  /** A phone number already known (a phone order's), used when there is no bill to read. */
  phone?: string | null;
  captainName: string;
  /** "Came 9:06 pm · 12 min". */
  came: string;
  /** Opens the customer dialog in the sheet's place; absent when the bill cannot take a name. */
  onEditCustomer?: () => void;
  /** Print bill, then what the guest's ⋯ menu held, in that order. */
  actions: BillViewAction[];
  onClose: () => void;
}

/**
 * What a tap on the guest's name opens (cafe-dine-in-ux I4): who they are, their captain, when
 * they came, and every action that is not the card's main button. The captain picker opens in
 * the sheet's place, with Back to it.
 */
export function GuestSheet({
  title,
  captainTitle,
  groupId,
  customerName,
  purchaseId,
  phone,
  captainName,
  came,
  onEditCustomer,
  actions,
  onClose,
}: GuestSheetProps) {
  const [picking, setPicking] = useState(false);
  const bill = useQuery({
    queryKey: ['cafe', 'table-bill', purchaseId],
    queryFn: () => cartApi.get(purchaseId ?? ''),
    enabled: purchaseId !== null,
    gcTime: 0,
  });
  const number = bill.data?.customerPhone?.trim() || phone?.trim() || '';
  const who = customerName.trim() || 'No name';

  return (
    <Modal open onClose={onClose} size="sm">
      {picking ? (
        <CaptainPickerPanes
          title={captainTitle ?? title}
          groupId={groupId}
          current={captainName}
          onDone={() => setPicking(false)}
          onBack={() => setPicking(false)}
        />
      ) : (
        <>
          <Modal.Header title={title} onClose={onClose} />
          <Modal.Body>
            <Stack gap="md">
              <Box as="dl" className={productChrome.cafeGuestFacts}>
                <Box className={productChrome.cafeGuestFact}>
                  <Text as="dt" variant="caption" color="secondary">
                    Customer
                  </Text>
                  <Text as="dd" className={productChrome.cafeGuestFactValue}>
                    {number ? `${who} · ${number}` : who}
                  </Text>
                  {onEditCustomer ? (
                    <Button type="button" variant="ghost" size="sm" onClick={onEditCustomer}>
                      Edit
                    </Button>
                  ) : null}
                </Box>
                <Box className={productChrome.cafeGuestFact}>
                  <Text as="dt" variant="caption" color="secondary">
                    Captain
                  </Text>
                  <Text as="dd" className={productChrome.cafeGuestFactValue}>
                    {captainName.trim() || 'None'}
                  </Text>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={captainName.trim() ? 'Change captain' : 'Pick captain'}
                    onClick={() => setPicking(true)}
                  >
                    {captainName.trim() ? 'Change' : 'Pick'}
                  </Button>
                </Box>
                <Box className={productChrome.cafeGuestFact}>
                  <Text as="dt" variant="caption" color="secondary">
                    Came
                  </Text>
                  <Text as="dd" className={productChrome.cafeGuestFactValue}>
                    {came}
                  </Text>
                </Box>
              </Box>
              {actions.length ? (
                <Stack gap="xs" role="group" aria-label="Actions">
                  {actions.map((action) => (
                    <Button
                      key={action.id}
                      type="button"
                      variant="outline"
                      className={productChrome.cafeGuestAction}
                      disabled={action.disabled}
                      onClick={action.onSelect}
                    >
                      {action.label}
                    </Button>
                  ))}
                </Stack>
              ) : null}
            </Stack>
          </Modal.Body>
          <Modal.Footer>
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
          </Modal.Footer>
        </>
      )}
    </Modal>
  );
}
