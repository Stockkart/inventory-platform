import { describe, expect, it } from 'vitest';
import {
  INVOICE_BRANDING_MAX_BYTES,
  invoiceBrandingChoices,
  invoiceBrandingFileProblem,
  mergeBrandingAfterImageChange,
} from './invoice-branding';
import type { InvoiceBranding } from './invoice-settings.types';

const EMPTY_IMAGE = { present: false, width: null, height: null, bytes: null, updatedAt: null };
const STORED_IMAGE = {
  present: true,
  width: 600,
  height: 240,
  bytes: 41234,
  updatedAt: '2026-12-10T10:00:00Z',
};

function branding(overrides: Partial<InvoiceBranding> = {}): InvoiceBranding {
  return {
    canEdit: true,
    logo: { ...STORED_IMAGE, enabled: true, position: 'LEFT', size: 'MEDIUM' },
    signature: { ...EMPTY_IMAGE, enabled: false, size: 'MEDIUM' },
    watermark: { ...EMPTY_IMAGE, enabled: false, placement: 'CENTER', fade: 'LIGHT' },
    ...overrides,
  };
}

describe('invoiceBrandingFileProblem', () => {
  it.each([
    ['logo.png', 'image/png'],
    ['logo.jpg', 'image/jpeg'],
  ])('accepts %s', (name, type) => {
    expect(invoiceBrandingFileProblem({ name, type, size: 1024 })).toBeNull();
  });

  it.each([
    ['logo.gif', 'image/gif'],
    ['logo.svg', 'image/svg+xml'],
    ['bill.pdf', 'application/pdf'],
  ])('refuses %s', (name, type) => {
    expect(invoiceBrandingFileProblem({ name, type, size: 1024 })).toBe(
      'Image must be a PNG or JPEG',
    );
  });

  it('goes by the file name when the system gives no type', () => {
    expect(invoiceBrandingFileProblem({ name: 'SIGN.JPEG', type: '', size: 1024 })).toBeNull();
    expect(invoiceBrandingFileProblem({ name: 'sign.webp', type: '', size: 1024 })).toBe(
      'Image must be a PNG or JPEG',
    );
  });

  it('allows exactly 2 MB and refuses one byte more', () => {
    const file = { name: 'logo.png', type: 'image/png' };
    expect(invoiceBrandingFileProblem({ ...file, size: INVOICE_BRANDING_MAX_BYTES })).toBeNull();
    expect(invoiceBrandingFileProblem({ ...file, size: INVOICE_BRANDING_MAX_BYTES + 1 })).toBe(
      'Image must be at most 2 MB',
    );
  });

  it('reports the wrong type first when a file is both wrong and too big', () => {
    expect(
      invoiceBrandingFileProblem({
        name: 'scan.pdf',
        type: 'application/pdf',
        size: INVOICE_BRANDING_MAX_BYTES + 1,
      }),
    ).toBe('Image must be a PNG or JPEG');
  });
});

describe('invoiceBrandingChoices', () => {
  it('keeps the choices and drops the stored-image facts', () => {
    expect(invoiceBrandingChoices(branding())).toEqual({
      logo: { enabled: true, position: 'LEFT', size: 'MEDIUM' },
      signature: { enabled: false, size: 'MEDIUM' },
      watermark: { enabled: false, placement: 'CENTER', fade: 'LIGHT' },
    });
  });
});

describe('mergeBrandingAfterImageChange', () => {
  it('takes the server choices for an image that was just added', () => {
    const local = branding();
    const server = branding({
      signature: { ...STORED_IMAGE, enabled: true, size: 'SMALL' },
    });
    expect(mergeBrandingAfterImageChange(local, server, 'signature').signature).toEqual({
      ...STORED_IMAGE,
      enabled: true,
      size: 'SMALL',
    });
  });

  it('keeps unsaved choices on the other images', () => {
    // On screen the logo was moved to the right and not saved yet; the server still says LEFT.
    const local = branding({
      logo: { ...STORED_IMAGE, enabled: false, position: 'RIGHT', size: 'LARGE' },
    });
    const server = branding({
      signature: { ...STORED_IMAGE, enabled: true, size: 'MEDIUM' },
    });
    expect(mergeBrandingAfterImageChange(local, server, 'signature').logo).toEqual({
      ...STORED_IMAGE,
      enabled: false,
      position: 'RIGHT',
      size: 'LARGE',
    });
  });

  it('keeps unsaved choices when an image is replaced, with the new image facts', () => {
    const local = branding({
      logo: { ...STORED_IMAGE, enabled: true, position: 'CENTER', size: 'SMALL' },
    });
    const replaced = { ...STORED_IMAGE, width: 300, bytes: 999, updatedAt: '2026-12-11T09:00:00Z' };
    const server = branding({
      logo: { ...replaced, enabled: true, position: 'LEFT', size: 'MEDIUM' },
    });
    expect(mergeBrandingAfterImageChange(local, server, 'logo').logo).toEqual({
      ...replaced,
      enabled: true,
      position: 'CENTER',
      size: 'SMALL',
    });
  });

  it('takes the server choices for an image that was just removed', () => {
    const local = branding({
      logo: { ...STORED_IMAGE, enabled: true, position: 'RIGHT', size: 'LARGE' },
    });
    const server = branding({
      logo: { ...EMPTY_IMAGE, enabled: false, position: 'LEFT', size: 'MEDIUM' },
    });
    expect(mergeBrandingAfterImageChange(local, server, 'logo').logo).toEqual({
      ...EMPTY_IMAGE,
      enabled: false,
      position: 'LEFT',
      size: 'MEDIUM',
    });
  });

  it('follows the server on who may edit', () => {
    const merged = mergeBrandingAfterImageChange(branding(), branding({ canEdit: false }), 'logo');
    expect(merged.canEdit).toBe(false);
  });
});
