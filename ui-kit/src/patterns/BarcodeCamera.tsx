import { useEffect, useRef } from 'react';
import type { IScannerControls } from '@zxing/browser';
import { cn } from '../utils/cn';
import styles from './BarcodeCamera.module.css';

/** Why the camera could not start, in words a shop worker can act on. */
export type BarcodeCameraProblem = 'blocked' | 'missing' | 'insecure' | 'failed';

export interface BarcodeCameraProps {
  /** Called for every code the camera reads; the same code is reported again on every frame. */
  onDetected: (code: string) => void;
  /** Called once when the camera cannot start. */
  onProblem?: (problem: BarcodeCameraProblem) => void;
  /** What the view is, for screen readers. */
  label?: string;
  className?: string;
}

/** Shop barcodes (EAN, UPC, Code 128 / 39, ITF) and QR codes. */
async function loadReader() {
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
    import('@zxing/browser'),
    import('@zxing/library'),
  ]);
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.CODE_128,
    BarcodeFormat.CODE_39,
    BarcodeFormat.ITF,
    BarcodeFormat.QR_CODE,
  ]);
  return new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120 });
}

function problemOf(error: unknown): BarcodeCameraProblem {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'blocked';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'missing';
  return 'failed';
}

/**
 * Live rear-camera view that reads barcodes. The reader library is loaded only in the browser
 * (the web app is server-rendered), and the camera is released when the view unmounts.
 */
export function BarcodeCamera({
  onDetected,
  onProblem,
  label = 'Camera',
  className,
}: BarcodeCameraProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onDetectedRef = useRef(onDetected);
  const onProblemRef = useRef(onProblem);
  onDetectedRef.current = onDetected;
  onProblemRef.current = onProblem;

  useEffect(() => {
    let controls: IScannerControls | null = null;
    let stopped = false;
    const video = videoRef.current;
    if (!video) return undefined;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      onProblemRef.current?.(window.isSecureContext ? 'missing' : 'insecure');
      return undefined;
    }
    void (async () => {
      try {
        const reader = await loadReader();
        if (stopped) return;
        const started = await reader.decodeFromConstraints(
          { audio: false, video: { facingMode: { ideal: 'environment' } } },
          video,
          (result) => {
            const text = result?.getText();
            if (text) onDetectedRef.current(text);
          },
        );
        if (stopped) started.stop();
        else controls = started;
      } catch (error) {
        if (!stopped) onProblemRef.current?.(problemOf(error));
      }
    })();
    return () => {
      stopped = true;
      controls?.stop();
    };
  }, []);

  return (
    <div className={cn(styles.root, className)}>
      <video ref={videoRef} className={styles.video} muted playsInline aria-label={label} />
      <span className={styles.aim} aria-hidden="true" />
    </div>
  );
}
