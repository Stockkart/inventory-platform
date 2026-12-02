import { describe, expect, it } from 'vitest';
import {
  LEGAL_LINKS,
  PRIVACY_POLICY,
  REFUND_POLICY,
  SECURITY_POLICY,
  TERMS_OF_SERVICE,
} from './legal';

const DOCUMENTS = [PRIVACY_POLICY, TERMS_OF_SERVICE, SECURITY_POLICY, REFUND_POLICY];

function allText(document: (typeof DOCUMENTS)[number]): string {
  return [
    document.title,
    ...document.intro,
    ...document.sections.flatMap((s) => [s.title, ...(s.paragraphs ?? []), ...(s.items ?? [])]),
  ].join('\n');
}

describe('legal pages', () => {
  it('links every page once from the footer, each at its own path', () => {
    expect(LEGAL_LINKS.map((link) => link.href)).toEqual(DOCUMENTS.map((d) => d.path));
    expect(new Set(DOCUMENTS.map((d) => d.path)).size).toBe(DOCUMENTS.length);
  });

  it('gives every page a way to reach us', () => {
    for (const document of DOCUMENTS) {
      expect(document.sections.some((section) => section.contact)).toBe(true);
    }
  });

  it('has no unfilled placeholders and no claim of a registered company', () => {
    for (const document of DOCUMENTS) {
      const text = allText(document);
      expect(text).not.toMatch(/\[[^\]]*\]/);
      expect(text).not.toMatch(/Private Limited|LLP|CIN|registered office/i);
    }
  });

  it('does not say prices include GST', () => {
    expect(allText(TERMS_OF_SERVICE)).not.toMatch(/GST at|include[s]? GST/i);
  });
});
