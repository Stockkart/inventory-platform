import { useNavigate } from 'react-router';
import { isApiError, type ApiError } from '@inventory-platform/api-client';
import { EXTRA_STAFF_PAYMENT_PATH } from '@inventory-platform/contracts';
import { Alert, Button, Stack, Text } from '@inventory-platform/ui-kit';
import { useHrAccess } from '../access/useHrAccess';

/** The shop's plan covers no more staff (8053), on adding or approving an employee. */
export function isStaffLimitError(error: unknown): error is ApiError {
  return isApiError(error) && error.code === 'HR_STAFF_LIMIT_REACHED';
}

/** The way to more staff: the purchase, or who to ask when this login cannot open Payment. */
export function BuyExtraStaff() {
  const navigate = useNavigate();
  const { canPay } = useHrAccess();
  return canPay ? (
    <Button
      type="button"
      variant="solid"
      size="sm"
      onClick={() => navigate(EXTRA_STAFF_PAYMENT_PATH)}
    >
      Buy extra staff
    </Button>
  ) : (
    <Text variant="caption">Ask the owner to buy extra staff.</Text>
  );
}

export interface StaffLimitAlertProps {
  /** The last add or approve error; nothing shows for any other kind. */
  error: unknown;
}

/** The API's message, word for word, with the way to more staff. */
export function StaffLimitAlert({ error }: StaffLimitAlertProps) {
  if (!isStaffLimitError(error)) return null;
  return (
    <Alert variant="danger">
      <Stack gap="sm" align="start">
        <Text>{error.message}</Text>
        <BuyExtraStaff />
      </Stack>
    </Alert>
  );
}
