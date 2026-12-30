import { useMutation } from '@tanstack/react-query';
import { useNotify } from '@inventory-platform/session';
import { Button, Modal, Text } from '@inventory-platform/ui-kit';
import { tableFoodApi } from '../api/tableFood.api';
import { useTableCooking } from '../queries/tableFood.queries';

interface FoodServedDialogProps {
  tableName: string;
  /** The party that has just paid. */
  groupId: string;
  onClose: () => void;
}

/**
 * Asked after a table's payment, only while the party still has food in Cooking: Yes marks it all
 * delivered, which frees the table. Any other answer leaves the table as Paid.
 */
export function FoodServedDialog({ tableName, groupId, onClose }: FoodServedDialogProps) {
  const { data: cooking } = useTableCooking(groupId);
  const served = useMutation({
    mutationFn: (orderIds: string[]) => tableFoodApi.markServed(orderIds),
    onSuccess: () => useNotify.success(`${tableName} is free.`),
    onError: () =>
      useNotify.error(
        `The payment is saved, but not all food could be marked as delivered. ${tableName} stays taken: mark it in Cooking.`,
      ),
    onSettled: onClose,
  });
  if (!cooking?.length) return null;
  const close = () => {
    if (!served.isPending) onClose();
  };

  return (
    <Modal open onClose={close} size="sm">
      <Modal.Header title="Has all the food been served?" onClose={close} />
      <Modal.Body>
        <Text>
          {tableName} is paid and still has food in Cooking. Yes marks it delivered and frees the
          table.
        </Text>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline" disabled={served.isPending} onClick={close}>
          Not yet
        </Button>
        <Button loading={served.isPending} onClick={() => served.mutate(cooking)}>
          Yes, all served
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
