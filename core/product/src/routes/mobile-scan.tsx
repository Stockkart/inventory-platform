import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { phoneScannerDeviceApi, phoneScannerProblem } from '@inventory-platform/product/api';
import {
  Alert,
  BarcodeCamera,
  Box,
  Button,
  Card,
  CardBody,
  FormField,
  Input,
  Spinner,
  Stack,
  Text,
  surfaceChrome,
  type BarcodeCameraProblem,
} from '@inventory-platform/ui-kit';
import {
  cleanPairCode,
  createScanGate,
  pairSecretFromHash,
  readDevice,
  scanFeedback,
  writeDevice,
  type StoredDevice,
} from '../lib/phoneScan';

export function meta() {
  return [
    { title: 'Phone scanner - StockKart' },
    {
      name: 'description',
      content: 'Use this phone as the barcode scanner of Scan & Sell and Product Search',
    },
  ];
}

/** How often the phone asks whether Scan & Sell or Product Search is open on the computer (R2.5). */
const STATUS_POLL_MS = 10_000;
const RECENT_SCANS = 5;

const ENDED_MESSAGE = 'This phone is not connected any more. Type the new code from the computer.';

const CAMERA_MESSAGES: Record<BarcodeCameraProblem, string> = {
  blocked:
    'The camera is blocked. Allow camera access for this site in the browser settings, then reload.',
  missing: 'No camera was found on this phone.',
  insecure: 'The camera only works on a secure (https) page. Open the link from the QR code.',
  failed: 'The camera could not start. Close other apps that use the camera and reload.',
};

interface ScanLine {
  key: number;
  barcode: string;
  productName: string | null;
  /** Shown instead of a product when the scan could not be sent. */
  problem?: string;
}

type Phase = 'starting' | 'code' | 'connected';

/**
 * `/m/scan`: the phone side of the Scan & Sell phone scanner (spec phone-scanner). Opened from the
 * computer's QR code (secret after `#`) or typed with the 6-digit code. No login: the phone keeps
 * its own session token in this browser and can only send barcodes.
 */
export default function MobileScanPage() {
  const [phase, setPhase] = useState<Phase>('starting');
  const [device, setDevice] = useState<StoredDevice | null>(null);
  const [code, setCode] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [computerOnline, setComputerOnline] = useState(true);
  const [cameraProblem, setCameraProblem] = useState<BarcodeCameraProblem | null>(null);
  const [lines, setLines] = useState<ScanLine[]>([]);
  const gateRef = useRef(createScanGate());
  const audioRef = useRef<AudioContext | null>(null);
  const keyRef = useRef(0);

  const connect = useCallback((next: StoredDevice) => {
    writeDevice(next);
    setDevice(next);
    setMessage(null);
    setPhase('connected');
  }, []);

  const disconnected = useCallback((text = ENDED_MESSAGE) => {
    writeDevice(null);
    setDevice(null);
    setLines([]);
    setCode('');
    setMessage(text);
    setPhase('code');
  }, []);

  const claim = useCallback(
    async (pair: { pairSecret?: string; pairCode?: string }) => {
      setClaiming(true);
      setMessage(null);
      try {
        const claimed = await phoneScannerDeviceApi.claim(pair);
        connect({ token: claimed.deviceToken, shopName: claimed.shopName });
      } catch (err) {
        setMessage(
          phoneScannerProblem(err, 'Could not connect. Check the code and try again.').message,
        );
        setPhase('code');
      } finally {
        setClaiming(false);
      }
    },
    [connect],
  );

  // First load: the QR link's secret wins; else the phone's saved session; else ask for the code.
  useEffect(() => {
    const secret = pairSecretFromHash(window.location.hash);
    if (secret) {
      // The secret works once: take it out of the address bar and the browser history.
      window.history.replaceState(null, '', window.location.pathname);
      void claim({ pairSecret: secret });
      return;
    }
    const saved = readDevice();
    if (saved) connect(saved);
    else setPhase('code');
  }, [claim, connect]);

  // While connected: is the session still on, and is Scan & Sell open on the computer?
  useEffect(() => {
    if (phase !== 'connected' || !device) return undefined;
    let cancelled = false;
    const check = async () => {
      try {
        const status = await phoneScannerDeviceApi.status(device.token);
        if (cancelled) return;
        setComputerOnline(status.computerOnline);
        if (status.shopName && status.shopName !== device.shopName) {
          connect({ ...device, shopName: status.shopName });
        }
      } catch (err) {
        if (!cancelled && phoneScannerProblem(err, '').status === 401) disconnected();
      }
    };
    void check();
    const id = window.setInterval(() => void check(), STATUS_POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [phase, device, connect, disconnected]);

  const handleDetected = useCallback(
    (barcode: string) => {
      if (!device || !gateRef.current(barcode, Date.now())) return;
      const key = ++keyRef.current;
      setLines((prev) => [{ key, barcode, productName: null }, ...prev].slice(0, RECENT_SCANS));
      void (async () => {
        try {
          const result = await phoneScannerDeviceApi.scan(device.token, barcode);
          scanFeedback(result.productName != null, audioRef);
          setComputerOnline(result.computerOnline);
          setLines((prev) =>
            prev.map((line) =>
              line.key === key
                ? {
                    ...line,
                    productName: result.productName,
                    problem: result.productName == null ? 'Not found in this shop' : undefined,
                  }
                : line,
            ),
          );
        } catch (err) {
          const problem = phoneScannerProblem(err, 'Not sent. Check the internet and scan again.');
          if (problem.status === 401) {
            disconnected();
            return;
          }
          scanFeedback(false, audioRef);
          setLines((prev) =>
            prev.map((line) => (line.key === key ? { ...line, problem: problem.message } : line)),
          );
        }
      })();
    },
    [device, disconnected],
  );

  const handleCodeSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) {
      setMessage('Type all 6 digits shown on the computer.');
      return;
    }
    void claim({ pairCode: code });
  };

  const shell = (children: ReactNode) => (
    <Box
      display="flex"
      align="center"
      justify="center"
      padding="md"
      minHeight="screen"
      className={surfaceChrome.mobileUploadShell}
    >
      <Card className={surfaceChrome.maxW500}>
        <CardBody>
          <Stack gap="md">{children}</Stack>
        </CardBody>
      </Card>
    </Box>
  );

  if (phase === 'starting' || (claiming && phase !== 'code')) {
    return shell(
      <Stack gap="sm" align="center" padding="xl">
        <Spinner size="lg" />
        <Text>Connecting to the computer…</Text>
      </Stack>,
    );
  }

  if (phase === 'code' || !device) {
    return shell(
      <Box as="form" onSubmit={handleCodeSubmit}>
        <Stack gap="md">
          <Text variant="heading2">Phone scanner</Text>
          <Text color="secondary">
            On the computer, open Scan &amp; Sell or Product Search and press Phone. Scan the QR
            code, or type the 6-digit code here.
          </Text>
          {message ? <Alert variant="warning">{message}</Alert> : null}
          <FormField label="Code from the computer" htmlFor="pair-code">
            <Input
              id="pair-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              value={code}
              onChange={(e) => setCode(cleanPairCode(e.currentTarget.value))}
            />
          </FormField>
          <Button type="submit" fullWidth loading={claiming} disabled={claiming}>
            Connect
          </Button>
        </Stack>
      </Box>,
    );
  }

  const latest = lines[0];
  return shell(
    <>
      <Stack gap="xs">
        <Text variant="heading2">Phone scanner</Text>
        <Text color="secondary">
          {device.shopName ? `Connected to ${device.shopName}. ` : 'Connected. '}
          Point the camera at a barcode.
        </Text>
      </Stack>
      {!computerOnline ? (
        <Alert variant="warning">
          The computer is not connected. Open Scan &amp; Sell or Product Search on the computer;
          scans are kept until then.
        </Alert>
      ) : null}
      {cameraProblem ? (
        <Alert variant="danger">{CAMERA_MESSAGES[cameraProblem]}</Alert>
      ) : (
        <BarcodeCamera
          label="Camera for scanning barcodes"
          onDetected={handleDetected}
          onProblem={setCameraProblem}
        />
      )}
      {latest ? (
        <Alert variant={latest.problem ? 'danger' : latest.productName ? 'success' : 'info'}>
          {latest.problem
            ? `${latest.barcode}: ${latest.problem}`
            : latest.productName
            ? `Sent: ${latest.productName}`
            : `Sending ${latest.barcode}…`}
        </Alert>
      ) : null}
      {lines.length > 1 ? (
        <Stack gap="xs" as="ul" aria-label="Earlier scans">
          {lines.slice(1).map((line) => (
            <Box as="li" key={line.key}>
              <Text variant="caption" color={line.problem ? 'danger' : 'secondary'}>
                {line.productName ?? line.barcode}
                {line.problem ? ` · ${line.problem}` : ''}
              </Text>
            </Box>
          ))}
        </Stack>
      ) : null}
    </>,
  );
}
