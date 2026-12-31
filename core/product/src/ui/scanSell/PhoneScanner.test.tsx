import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { PhoneScannerLink } from '../../queries/phoneScanner.queries';
import { PhoneScannerButton, PhoneScannerDialog, spacedCode, typedAddress } from './PhoneScanner';

function link(over: Partial<PhoneScannerLink> = {}): PhoneScannerLink {
  return {
    state: 'waiting',
    pairing: null,
    expiresAt: '2030-01-01T16:00:00Z',
    start: vi.fn(),
    newCode: vi.fn(),
    disconnect: vi.fn(),
    busy: false,
    error: null,
    ...over,
  };
}

const OPEN = {
  sessionId: 's-1',
  pairUrl: 'https://stockkart.co.in/m/scan#p=secret',
  pairCode: '482913',
  pairExpiresAt: '2030-01-01T04:10:00Z',
  expiresAt: '2030-01-01T16:00:00Z',
  connectedBefore: null,
};

describe('PhoneScannerDialog', () => {
  it('shows the QR code, the code in two halves and where to type it', () => {
    render(<PhoneScannerDialog open onClose={vi.fn()} link={link({ pairing: OPEN })} />);
    expect(screen.getByLabelText('QR code for the phone')).toBeInTheDocument();
    expect(screen.getByText('482 913')).toBeInTheDocument();
    expect(screen.getByText(/open stockkart\.co\.in\/m\/scan on the/)).toBeInTheDocument();
    expect(screen.getByText('Waiting for the phone…')).toBeInTheDocument();
  });

  it('offers a new code once the code has expired', () => {
    const l = link({ pairing: { ...OPEN, pairExpiresAt: '2000-01-01T00:00:00Z' } });
    render(<PhoneScannerDialog open onClose={vi.fn()} link={l} />);
    expect(screen.getByText('This code has expired. Make a new one.')).toBeInTheDocument();
    expect(screen.queryByLabelText('QR code for the phone')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'New code' }));
    expect(l.newCode).toHaveBeenCalled();
  });

  it('when connected offers another phone and disconnect', () => {
    const l = link({ state: 'connected' });
    render(<PhoneScannerDialog open onClose={vi.fn()} link={l} />);
    expect(screen.getByText(/Phone connected/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pair another phone' }));
    expect(l.newCode).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect phone' }));
    expect(l.disconnect).toHaveBeenCalled();
  });

  it('says what a scan does on the page it is open on', () => {
    render(
      <PhoneScannerDialog
        open
        onClose={vi.fn()}
        link={link({ state: 'connected' })}
        connectedHint="Scan a barcode with the phone to search for it here."
      />,
    );
    expect(
      screen.getByText('Phone connected. Scan a barcode with the phone to search for it here.'),
    ).toBeInTheDocument();
  });

  it('with no session offers to show the QR code', () => {
    const l = link({ state: 'off' });
    render(<PhoneScannerDialog open onClose={vi.fn()} link={l} />);
    expect(screen.queryByRole('button', { name: 'Disconnect phone' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show QR code' }));
    expect(l.start).toHaveBeenCalled();
  });
});

describe('PhoneScannerButton', () => {
  it('is hidden on a phone-sized screen', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(max-width: 767px)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    try {
      render(<PhoneScannerButton state="connected" onClick={vi.fn()} />);
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('says when a phone is connected', () => {
    const { rerender } = render(<PhoneScannerButton state="off" onClick={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Use a phone as the scanner' })).toBeInTheDocument();
    rerender(<PhoneScannerButton state="connected" onClick={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Phone scanner: connected' })).toHaveTextContent(
      'On',
    );
  });
});

describe('helpers', () => {
  it('formats the code and the address', () => {
    expect(spacedCode('123456')).toBe('123 456');
    expect(typedAddress('https://stockkart.co.in/m/scan#p=x')).toBe('stockkart.co.in/m/scan');
    expect(typedAddress('not a url')).toBe('/m/scan');
  });
});
