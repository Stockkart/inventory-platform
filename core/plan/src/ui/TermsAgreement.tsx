import { Checkbox, Link, Stack, Text } from '@inventory-platform/ui-kit';
import { TERMS_ACCEPTANCE_SENTENCE } from '../checkout/payButton';
import { REFUND_POLICY, TERMS_OF_SERVICE } from '../model/legal';

export interface TermsAgreementProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/**
 * The no-refund agreement the shop ticks before Pay; the API refuses checkout without it. The
 * policy links sit under the box, not inside its label, so opening one never ticks the box.
 */
export function TermsAgreement({ checked, onChange, disabled }: TermsAgreementProps) {
  return (
    <Stack gap="xs">
      <Checkbox
        id="plan-terms-agreement"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        label={`I agree to the Terms and Refund Policy. ${TERMS_ACCEPTANCE_SENTENCE}`}
      />
      <Text variant="caption" color="secondary">
        Read the{' '}
        <Link href={TERMS_OF_SERVICE.path} target="_blank" rel="noopener noreferrer">
          Terms
        </Link>{' '}
        and the{' '}
        <Link href={REFUND_POLICY.path} target="_blank" rel="noopener noreferrer">
          Refund Policy
        </Link>
        .
      </Text>
    </Stack>
  );
}
