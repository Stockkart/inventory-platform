import { CONTACT_PAGE } from '../model/legal';
import { LegalPage, legalMeta } from '../ui/LegalPage';

export function meta() {
  return legalMeta(CONTACT_PAGE);
}

export default function ContactPage() {
  return <LegalPage document={CONTACT_PAGE} />;
}
