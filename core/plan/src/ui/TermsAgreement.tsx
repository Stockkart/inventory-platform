import { Checkbox, Link, Text, surfaceChrome } from '@inventory-platform/ui-kit';
import { TERMS_ACCEPTANCE_SENTENCE } from '../checkout/payButton';
import { REFUND_POLICY, TERMS_OF_SERVICE } from '../model/legal';

export interface TermsAgreementProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/**
 * The no-refund agreement the shop ticks before Pay; the API refuses checkout without it. The
 * policy links sit inside the label: a click on a link never ticks the box.
 */
export function TermsAgreement({ checked, onChange, disabled }: TermsAgreementProps) {
  return (
    <Checkbox
      id="plan-terms-agreement"
      className={surfaceChrome.planCheckoutConsent}
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.target.checked)}
      label={
        <>
          I agree to the{' '}
          <Link href={TERMS_OF_SERVICE.path} target="_blank" rel="noopener noreferrer">
            Terms
          </Link>{' '}
          and{' '}
          <Link href={REFUND_POLICY.path} target="_blank" rel="noopener noreferrer">
            Refund Policy
          </Link>
          .
          <Text as="span" className={surfaceChrome.planCheckoutConsentNote}>
            {TERMS_ACCEPTANCE_SENTENCE}
          </Text>
        </>
      }
    />
  );
}
