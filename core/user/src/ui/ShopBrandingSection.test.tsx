import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InvoiceBranding } from '../model/invoice-settings.types';
import { ShopBrandingSection } from './ShopBrandingSection';

const api = vi.hoisted(() => ({
  getInvoiceSettings: vi.fn(),
  updateInvoiceSettings: vi.fn(),
  getInvoiceBrandingImage: vi.fn(async () => new Blob()),
}));
vi.mock('../api/shops.api', () => ({ shopsApi: api }));

const image = { enabled: true, width: null, height: null, bytes: null, updatedAt: null };
const branding: InvoiceBranding = {
  canEdit: true,
  logo: { ...image, present: true, position: 'LEFT', size: 'MEDIUM' },
  signature: { ...image, present: false, size: 'MEDIUM' },
  watermark: { ...image, present: false, placement: 'CENTER', fade: 'LIGHT' },
};

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  api.getInvoiceSettings.mockResolvedValue({ branding });
  api.updateInvoiceSettings.mockResolvedValue({ branding });
});
afterEach(() => vi.clearAllMocks());

describe('ShopBrandingSection (HR-only shop)', () => {
  it('offers logo and signature for payslips and saves only those choices', async () => {
    render(<ShopBrandingSection />);

    expect(await screen.findByRole('group', { name: 'Signature' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Watermark' })).not.toBeInTheDocument();
    expect(screen.queryByText(/bills/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Show on payslips'));
    fireEvent.click(screen.getByRole('button', { name: 'Save logo and signature' }));

    await waitFor(() => expect(api.updateInvoiceSettings).toHaveBeenCalledTimes(1));
    expect(Object.keys(api.updateInvoiceSettings.mock.calls[0][0])).toEqual(['branding']);
    expect(api.updateInvoiceSettings.mock.calls[0][0].branding.logo.enabled).toBe(false);
  });

  it('shows nothing when the server offers no pictures', async () => {
    api.getInvoiceSettings.mockResolvedValue({});
    const { container } = render(<ShopBrandingSection />);
    await waitFor(() => expect(api.getInvoiceSettings).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
