import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CustomerSearchPanel, cartApi } from '@inventory-platform/product';
import type { CustomerResponse } from '@inventory-platform/user/types';
import { Alert, Button, Modal, Stack } from '@inventory-platform/ui-kit';
import { cafeTableKeys } from '../queries/keys';

interface TableCustomerDialogProps {
  title: string;
  purchaseId: string;
  /** The name on the card now. */
  name: string;
  onClose: () => void;
}

/** The customer on a table's bill, picked the way Sell picks one. */
export function TableCustomerDialog({
  title,
  purchaseId,
  name,
  onClose,
}: TableCustomerDialogProps) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<CustomerResponse | null>(null);
  const [walkIn, setWalkIn] = useState(name);
  // A bare name is saved as a walk-in guest, so sending an unchanged one would unlink a saved customer.
  const unchanged = !selected && walkIn.trim() === name.trim();
  // The API ignores empty fields: there is no way to take a customer off a bill from here.
  const empty = !selected && !walkIn.trim();
  const save = useMutation({
    mutationFn: () => {
      const picked: Partial<CustomerResponse> = selected ?? { name: walkIn };
      const fields = {
        customerId: selected?.customerId,
        customerName: picked.name?.trim(),
        customerPhone: picked.phone,
        customerEmail: picked.email,
        customerAddress: picked.address,
        customerGstin: picked.gstin,
        customerDlNo: picked.dlNo,
        customerPan: picked.pan,
        customerPartyType: picked.partyType,
      };
      return cartApi.add({
        businessType: 'cafe',
        purchaseId,
        items: [],
        ...Object.fromEntries(Object.entries(fields).filter(([, value]) => value)),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: cafeTableKeys.board() });
      onClose();
    },
  });

  return (
    <Modal open onClose={onClose} size="sm">
      <Modal.Header title={title} onClose={onClose} />
      <Modal.Body>
        <Stack gap="md">
          {save.isError ? <Alert variant="danger">{save.error.message}</Alert> : null}
          <CustomerSearchPanel
            idPrefix="table-card"
            selected={selected}
            onSelect={setSelected}
            onClear={() => {
              setSelected(null);
              setWalkIn('');
            }}
            walkInName={walkIn}
            onWalkInNameChange={setWalkIn}
          />
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          loading={save.isPending}
          disabled={empty}
          onClick={() => (unchanged ? onClose() : save.mutate())}
        >
          Save
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
