import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { installDevice, type DevicePrinting } from '@inventory-platform/device';
import { PrintersSection } from './PrintersSection';

describe('PrintersSection', () => {
  it('lists each document type and saves the printer picked', async () => {
    const printing = {
      print: vi.fn(),
      printers: vi.fn(async () => [{ name: 'TVS', isDefault: true, isVirtual: false }]),
      settings: vi.fn(async () => ({ label: { kind: 'named' as const, name: 'TSC' } })),
      save: vi.fn(async () => ({})),
    } satisfies DevicePrinting;
    installDevice({
      host: 'desktop',
      version: '1',
      canCapture: () => true,
      externalSignIn: false,
      printing,
    });
    render(<PrintersSection />);
    expect(await screen.findByText('TSC (not found)')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Printer for Bills/ }));
    fireEvent.click(screen.getByRole('option', { name: 'TVS' }));
    expect(printing.save).toHaveBeenCalledWith('bill', { kind: 'named', name: 'TVS' });
  });
});
