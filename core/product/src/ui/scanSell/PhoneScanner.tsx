import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Smartphone } from 'lucide-react';
import {
  Alert,
  Badge,
  Box,
  Button,
  Icon,
  Inline,
  Modal,
  Spinner,
  Stack,
  Text,
  useMatchMedia,
} from '@inventory-platform/ui-kit';
import type { PhoneScannerLink } from '../../queries/phoneScanner.queries';
import { pageStyles } from '../registration-layout-styles';

/** "10:45 pm" in the shop's local time. */
function clockTime(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

/** "123 456": easier to read out and type. */
export function spacedCode(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}

/** Where to type the code on the phone, from the QR link: `stockkart.co.in/m/scan`. */
export function typedAddress(pairUrl: string): string {
  try {
    const url = new URL(pairUrl);
    return `${url.host}${url.pathname}`;
  } catch {
    return '/m/scan';
  }
}

/** Re-renders every few seconds so an expired code shows as expired. */
function useNow(intervalMs = 5_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Below this width the Phone button is hidden. */
export const PHONE_SCANNER_HIDDEN_QUERY = '(max-width: 767px)';

interface PhoneScannerButtonProps {
  state: PhoneScannerLink['state'];
  onClick: () => void;
}

/** Next to the scan box: opens the phone scanner dialog and shows whether a phone is connected. */
export function PhoneScannerButton({ state, onClick }: PhoneScannerButtonProps) {
  // On a phone-sized screen this page is already on a phone: no second phone needed, and the
  // search box keeps its room.
  const narrow = useMatchMedia(PHONE_SCANNER_HIDDEN_QUERY);
  const connected = state === 'connected';
  if (narrow) return null;
  return (
    <Button
      type="button"
      variant="outline"
      onClick={onClick}
      leftIcon={<Icon icon={Smartphone} size="sm" aria-hidden />}
      aria-label={connected ? 'Phone scanner: connected' : 'Use a phone as the scanner'}
      data-phone-scanner-button
    >
      Phone
      {connected ? <Badge variant="success">On</Badge> : null}
    </Button>
  );
}

interface PhoneScannerDialogProps {
  open: boolean;
  onClose: () => void;
  link: PhoneScannerLink;
  /** What happens to a scan on this page, shown once the phone is connected. */
  connectedHint?: string;
}

const DEFAULT_CONNECTED_HINT = 'Scan barcodes with the phone; each one is added to the bill here.';

/** Pair a phone with this computer's Scan & Sell, see its state, or disconnect it. */
export function PhoneScannerDialog({
  open,
  onClose,
  link,
  connectedHint = DEFAULT_CONNECTED_HINT,
}: PhoneScannerDialogProps) {
  const now = useNow();
  const { state, pairing, busy, error } = link;
  const pairingExpired = pairing != null && new Date(pairing.pairExpiresAt).getTime() <= now;
  const connected = state === 'connected';

  return (
    <Modal open={open} onClose={onClose} size="md">
      <Modal.Header title="Use your phone as the scanner" />
      <Modal.Body>
        <Box className={pageStyles.qrModalBody}>
          {error ? <Alert variant="danger">{error}</Alert> : null}

          {connected ? <Alert variant="success">Phone connected. {connectedHint}</Alert> : null}

          {pairing && !pairingExpired ? (
            <>
              <Box className={pageStyles.qrCodeFrame}>
                <QRCodeSVG value={pairing.pairUrl} size={208} aria-label="QR code for the phone" />
              </Box>
              <Stack gap="xs" align="center">
                <Text align="center" className={pageStyles.qrLead}>
                  Scan this with the phone camera. Or open {typedAddress(pairing.pairUrl)} on the
                  phone and type:
                </Text>
                <Text as="p" variant="heading2" weight="semibold" data-phone-scanner-code>
                  {spacedCode(pairing.pairCode)}
                </Text>
                <Text variant="caption" color="secondary" align="center">
                  Works once, until {clockTime(pairing.pairExpiresAt)}.
                  {connected ? ' The phone in use keeps working until the new one connects.' : ''}
                </Text>
              </Stack>
              {!connected ? (
                <Inline gap="sm" align="center">
                  <Spinner size="sm" />
                  <Text className={pageStyles.qrStatus}>Waiting for the phone…</Text>
                </Inline>
              ) : null}
            </>
          ) : null}

          {pairing && pairingExpired ? (
            <Alert variant="warning">This code has expired. Make a new one.</Alert>
          ) : null}

          {!pairing && state === 'waiting' ? (
            <Text className={pageStyles.qrLead}>No phone is connected yet.</Text>
          ) : null}

          {state === 'off' && !pairing && !busy && !error ? (
            <Text className={pageStyles.qrLead}>
              Scan products with a phone camera; everything else stays on this computer.
            </Text>
          ) : null}
          {state === 'off' && busy ? <Spinner size="sm" /> : null}

          {connected && link.expiresAt ? (
            <Text variant="caption" color="secondary">
              The phone stays connected until {clockTime(link.expiresAt)}.
            </Text>
          ) : null}
        </Box>
      </Modal.Body>
      <Modal.Footer>
        {state !== 'off' ? (
          <Button type="button" variant="ghost" onClick={link.disconnect} disabled={busy}>
            Disconnect phone
          </Button>
        ) : null}
        {state === 'off' ? (
          <Button type="button" onClick={link.start} disabled={busy}>
            Show QR code
          </Button>
        ) : !pairing || pairingExpired ? (
          <Button type="button" variant="outline" onClick={link.newCode} disabled={busy}>
            {connected ? 'Pair another phone' : 'New code'}
          </Button>
        ) : null}
        <Button type="button" variant={connected ? 'solid' : 'outline'} onClick={onClose}>
          {connected ? 'Done' : 'Close'}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
