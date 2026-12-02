import { ABOUT_PAGE } from '../model/legal';
import { LegalPage, legalMeta } from '../ui/LegalPage';

export function meta() {
  return legalMeta(ABOUT_PAGE);
}

export default function AboutPage() {
  return <LegalPage document={ABOUT_PAGE} />;
}
