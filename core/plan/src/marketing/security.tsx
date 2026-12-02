import { SECURITY_POLICY } from '../model/legal';
import { LegalPage, legalMeta } from '../ui/LegalPage';

export function meta() {
  return legalMeta(SECURITY_POLICY);
}

export default function SecurityPage() {
  return <LegalPage document={SECURITY_POLICY} />;
}
