import { PRIVACY_POLICY } from '../model/legal';
import { LegalPage, legalMeta } from '../ui/LegalPage';

export function meta() {
  return legalMeta(PRIVACY_POLICY);
}

export default function PrivacyPage() {
  return <LegalPage document={PRIVACY_POLICY} />;
}
