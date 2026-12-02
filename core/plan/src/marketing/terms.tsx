import { TERMS_OF_SERVICE } from '../model/legal';
import { LegalPage, legalMeta } from '../ui/LegalPage';

export function meta() {
  return legalMeta(TERMS_OF_SERVICE);
}

export default function TermsPage() {
  return <LegalPage document={TERMS_OF_SERVICE} />;
}
