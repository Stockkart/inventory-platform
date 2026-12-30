import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';

import MobileScanPage from '../routes/mobile-scan';
import { PHONE_DEVICE_STORAGE_KEY } from '../lib/phoneScan';
const device = vi.hoisted(() => ({ claim: vi.fn(), scan: vi.fn(), status: vi.fn() }));
vi.mock('@inventory-platform/product/api', async (original) => {
  const real = await original<typeof import('@inventory-platform/product/api')>();
  return { ...real, phoneScannerDeviceApi: device };
});

// The real camera needs a browser; this one reads whatever the test types.
vi.mock('@inventory-platform/ui-kit', async (original) => {
  const kit = await original<typeof import('@inventory-platform/ui-kit')>();
  function FakeCamera({ onDetected }: { onDetected: (code: string) => void }) {
    return (
      <kit.Button type="button" onClick={() => onDetected('8901262010016')}>
        fake scan
      </kit.Button>
    );
  }
  return { ...kit, BarcodeCamera: FakeCamera };
});

function unauthorized() {
  const headers = new AxiosHeaders();
  return new AxiosError('401', 'ERR', undefined, undefined, {
    status: 401,
    statusText: 'Unauthorized',
    headers,
    config: { headers },
    data: { error: 'not connected' },
  });
}

describe('MobileScanPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, '', '/m/scan');
    Object.values(device).forEach((fn) => fn.mockReset());
    device.status.mockResolvedValue({ shopName: 'Ali Store', expiresAt: '', computerOnline: true });
  });
  afterEach(() => window.localStorage.clear());

  it('connects from the QR link and removes the secret from the address', async () => {
    window.history.replaceState(null, '', '/m/scan#p=the-secret');
    device.claim.mockResolvedValue({ deviceToken: 'tok', shopName: 'Ali Store', expiresAt: '' });
    render(<MobileScanPage />);
    await screen.findByText(/Connected to Ali Store/);
    expect(device.claim).toHaveBeenCalledWith({ pairSecret: 'the-secret' });
    expect(window.location.hash).toBe('');
    expect(JSON.parse(window.localStorage.getItem(PHONE_DEVICE_STORAGE_KEY) ?? '{}').token).toBe(
      'tok',
    );
  });

  it('connects with the typed code and shows each scan result', async () => {
    device.claim.mockResolvedValue({ deviceToken: 'tok', shopName: 'Ali Store', expiresAt: '' });
    device.scan.mockResolvedValueOnce({
      seq: 1,
      barcode: '8901262010016',
      productName: 'Amul Butter',
      computerOnline: true,
    });
    render(<MobileScanPage />);
    fireEvent.change(await screen.findByLabelText('Code from the computer'), {
      target: { value: '123 456' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
    await screen.findByText(/Connected to Ali Store/);
    expect(device.claim).toHaveBeenCalledWith({ pairCode: '123456' });

    fireEvent.click(screen.getByRole('button', { name: 'fake scan' }));
    await screen.findByText('Sent: Amul Butter');
    expect(device.scan).toHaveBeenCalledWith('tok', '8901262010016');
    // the camera still sees it a moment later: counted once
    fireEvent.click(screen.getByRole('button', { name: 'fake scan' }));
    expect(device.scan).toHaveBeenCalledTimes(1);
  });

  it('says when the product is not in the shop and when the computer is away', async () => {
    window.localStorage.setItem(
      PHONE_DEVICE_STORAGE_KEY,
      JSON.stringify({ token: 'tok', shopName: 'Ali Store' }),
    );
    device.scan.mockResolvedValue({
      seq: 1,
      barcode: '8901262010016',
      productName: null,
      computerOnline: false,
    });
    render(<MobileScanPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'fake scan' }));
    await screen.findByText('8901262010016: Not found in this shop');
    expect(screen.getByText(/The computer is not connected/)).toBeInTheDocument();
  });

  it('asks for a new code when the session is over', async () => {
    window.localStorage.setItem(
      PHONE_DEVICE_STORAGE_KEY,
      JSON.stringify({ token: 'tok', shopName: null }),
    );
    device.status.mockRejectedValue(unauthorized());
    render(<MobileScanPage />);
    await screen.findByText(/not connected any more/);
    expect(screen.getByLabelText('Code from the computer')).toBeInTheDocument();
    await waitFor(() => expect(window.localStorage.getItem(PHONE_DEVICE_STORAGE_KEY)).toBeNull());
  });

  it('refuses a short code without calling the server', async () => {
    render(<MobileScanPage />);
    fireEvent.change(await screen.findByLabelText('Code from the computer'), {
      target: { value: '12' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
    expect(await screen.findByText('Type all 6 digits shown on the computer.')).toBeInTheDocument();
    expect(device.claim).not.toHaveBeenCalled();
  });
});
