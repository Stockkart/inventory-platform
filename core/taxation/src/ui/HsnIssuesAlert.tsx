import { Alert, Stack, Text } from '@inventory-platform/ui-kit';
import type { Gstr1HsnIssue } from '../model/types';

export interface HsnIssuesAlertProps {
  issues: Gstr1HsnIssue[] | undefined;
}

/**
 * Lines the GSTR-1 would file under a blank or invalid HSN. The portal rejects such a return, so
 * the shop fixes the product's HSN first, then downloads again. Renders nothing when all are valid.
 */
export function HsnIssuesAlert({ issues }: HsnIssuesAlertProps) {
  if (!issues || issues.length === 0) return null;
  return (
    <Alert variant="warning">
      <Stack gap="xs">
        <Text weight="semibold">
          {issues.length === 1 ? '1 line has' : `${issues.length} lines have`} a missing or invalid
          HSN. The GST portal will reject this return until each product has a 4, 6 or 8 digit HSN.
        </Text>
        {issues.map((issue) => (
          <Text key={`${issue.documentNo}|${issue.itemName}`} variant="caption">
            {issue.documentNo} · {issue.itemName} · {issue.hsn ? `HSN ${issue.hsn}` : 'no HSN'}
          </Text>
        ))}
      </Stack>
    </Alert>
  );
}
