import { REFUND_POLICY } from '../model/legal';
import { LegalPage, legalMeta } from '../ui/LegalPage';

export function meta() {
  return legalMeta(REFUND_POLICY);
}

export default function RefundPolicyPage() {
  return <LegalPage document={REFUND_POLICY} />;
}
