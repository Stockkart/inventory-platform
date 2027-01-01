import { describe, expect, it } from 'vitest';
import {
  ABOUT_PAGE,
  CONTACT_PAGE,
  LEGAL_LINKS,
  PRIVACY_POLICY,
  REFUND_POLICY,
  SECURITY_POLICY,
  TERMS_OF_SERVICE,
} from './legal';

const DOCUMENTS = [PRIVACY_POLICY, TERMS_OF_SERVICE, SECURITY_POLICY, REFUND_POLICY];
const ALL_PAGES = [...DOCUMENTS, ABOUT_PAGE, CONTACT_PAGE];

function allText(document: (typeof ALL_PAGES)[number]): string {
  return [
    document.title,
    ...document.intro,
    ...document.sections.flatMap((s) => [s.title, ...(s.paragraphs ?? []), ...(s.items ?? [])]),
  ].join('\n');
}

describe('legal pages', () => {
  it('links every page once from the footer, each at its own path', () => {
    expect(LEGAL_LINKS.map((link) => link.href)).toEqual(DOCUMENTS.map((d) => d.path));
    expect(new Set(ALL_PAGES.map((d) => d.path)).size).toBe(ALL_PAGES.length);
  });

  it('gives every page a way to reach us', () => {
    for (const document of ALL_PAGES) {
      expect(document.sections.some((section) => section.contact)).toBe(true);
    }
  });

  it('has no unfilled placeholders and no claim of a registered company', () => {
    for (const document of ALL_PAGES) {
      const text = allText(document);
      expect(text).not.toMatch(/\[[^\]]*\]/);
      expect(text).not.toMatch(/Private Limited|LLP|CIN|registered office/i);
    }
  });

  it('describes the product as ERP and POS software', () => {
    for (const document of [PRIVACY_POLICY, TERMS_OF_SERVICE, ABOUT_PAGE]) {
      expect(document.intro[0]).toContain('ERP and POS software');
      expect(allText(document)).not.toMatch(/inventory (management )?software/i);
    }
  });

  it('does not say prices include GST', () => {
    expect(allText(TERMS_OF_SERVICE)).not.toMatch(/GST at|include[s]? GST/i);
  });
});
