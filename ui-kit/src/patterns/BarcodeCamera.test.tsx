import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';

const zxing = vi.hoisted(() => ({
  decode: vi.fn(),
  stop: vi.fn(),
}));
vi.mock('@zxing/browser', () => ({
  BrowserMultiFormatReader: class {
    decodeFromConstraints = zxing.decode;
  },
}));
vi.mock('@zxing/library', () => ({
  BarcodeFormat: {
    EAN_13: 1,
    EAN_8: 2,
    UPC_A: 3,
    UPC_E: 4,
    CODE_128: 5,
    CODE_39: 6,
    ITF: 7,
    QR_CODE: 8,
  },
  DecodeHintType: { POSSIBLE_FORMATS: 2 },
}));

import { BarcodeCamera } from './BarcodeCamera';

describe('BarcodeCamera', () => {
  beforeEach(() => {
    zxing.decode.mockReset();
    zxing.stop.mockReset();
    vi.stubGlobal('isSecureContext', true);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn() },
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('opens the rear camera, reports each code read and lets the camera go on unmount', async () => {
    let callback: ((result?: { getText: () => string }) => void) | undefined;
    zxing.decode.mockImplementation(async (_constraints, _video, cb) => {
      callback = cb;
      return { stop: zxing.stop };
    });
    const onDetected = vi.fn();
    const { unmount } = render(<BarcodeCamera onDetected={onDetected} />);
    await waitFor(() => expect(zxing.decode).toHaveBeenCalled());
    expect(zxing.decode.mock.calls[0][0]).toEqual({
      audio: false,
      video: { facingMode: { ideal: 'environment' } },
    });
    callback?.({ getText: () => '8901262010016' });
    callback?.(undefined);
    expect(onDetected).toHaveBeenCalledTimes(1);
    expect(onDetected).toHaveBeenCalledWith('8901262010016');
    await waitFor(() => expect(zxing.decode.mock.results[0]?.type).toBe('return'));
    unmount();
    await waitFor(() => expect(zxing.stop).toHaveBeenCalled());
  });

  it('says the camera is blocked when permission is refused', async () => {
    const denied = new Error('denied');
    denied.name = 'NotAllowedError';
    zxing.decode.mockRejectedValue(denied);
    const onProblem = vi.fn();
    render(<BarcodeCamera onDetected={vi.fn()} onProblem={onProblem} />);
    await waitFor(() => expect(onProblem).toHaveBeenCalledWith('blocked'));
  });

  it('says the page must be secure on plain http', () => {
    vi.stubGlobal('isSecureContext', false);
    const onProblem = vi.fn();
    render(<BarcodeCamera onDetected={vi.fn()} onProblem={onProblem} />);
    expect(onProblem).toHaveBeenCalledWith('insecure');
    expect(zxing.decode).not.toHaveBeenCalled();
  });
});
