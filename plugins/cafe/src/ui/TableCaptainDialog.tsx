import { useState } from 'react';
import { Alert, Button, FormField, Inline, Input, Modal, Stack } from '@inventory-platform/ui-kit';
import { cafeTableOrdersApi } from '../api/cafe-table-orders.api';
import { useCaptainsQuery, useTableOrderAction } from '../queries/tableOrders';

interface TableCaptainDialogProps {
  tableName: string;
  groupId: string;
  /** The name on the card now. */
  name: string;
  onClose: () => void;
}

/** Who serves the table: one tap on an employee, or any typed name. */
export function TableCaptainDialog({ tableName, groupId, name, onClose }: TableCaptainDialogProps) {
  const [typed, setTyped] = useState(name);
  // Without the list (no HR in the plan, or it failed to load) the name is typed.
  const { data: captains = [] } = useCaptainsQuery();
  const save = useTableOrderAction((captain: string) =>
    cafeTableOrdersApi.setCaptain(groupId, captain),
  );
  const pick = (captain: string) => save.mutate(captain.trim(), { onSuccess: onClose });

  return (
    <Modal open onClose={onClose} size="sm">
      <Modal.Header title={`Captain at ${tableName}`} onClose={onClose} />
      <Modal.Body>
        <Stack gap="md">
          {save.isError ? <Alert variant="danger">{save.error.message}</Alert> : null}
          {captains.length ? (
            <Inline gap="xs" flexWrap role="group" aria-label="Employees">
              {captains.map((captain) => (
                <Button
                  key={captain}
                  size="sm"
                  variant={captain === name ? 'solid' : 'outline'}
                  aria-pressed={captain === name}
                  disabled={save.isPending}
                  onClick={() => pick(captain)}
                >
                  {captain}
                </Button>
              ))}
            </Inline>
          ) : null}
          <FormField label={captains.length ? 'Or type a name' : 'Name'} htmlFor="table-captain">
            <Input
              id="table-captain"
              value={typed}
              maxLength={60}
              onChange={(e) => setTyped(e.target.value)}
            />
          </FormField>
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          loading={save.isPending}
          onClick={() => (typed.trim() === name ? onClose() : pick(typed))}
        >
          Save
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
