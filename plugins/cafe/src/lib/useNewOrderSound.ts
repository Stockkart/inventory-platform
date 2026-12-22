import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * A short beep when the number of waiting orders goes up. Browsers only allow sound after a
 * tap, so it stays off until the cashier turns it on; that tap creates and resumes the one
 * shared AudioContext (iPad and Safari keep a context made later, outside a tap, suspended).
 */
export function useNewOrderSound(waiting: number | undefined) {
  const [enabled, setEnabled] = useState(false);
  const previous = useRef<number | undefined>(undefined);
  const context = useRef<AudioContext | null>(null);

  const setSoundOn = useCallback((on: boolean) => {
    if (on) {
      try {
        context.current ??= new AudioContext();
        void context.current.resume();
      } catch {
        // No audio device: the order still shows on the screen.
      }
    }
    setEnabled(on);
  }, []);

  useEffect(() => {
    if (
      enabled &&
      waiting !== undefined &&
      previous.current !== undefined &&
      waiting > previous.current
    ) {
      beep(context.current);
    }
    previous.current = waiting;
  }, [waiting, enabled]);

  useEffect(() => () => void context.current?.close().catch(() => undefined), []);

  return { soundOn: enabled, setSoundOn };
}

function beep(context: AudioContext | null) {
  if (!context) return;
  try {
    void context.resume();
    const tone = context.createOscillator();
    tone.frequency.value = 880;
    tone.connect(context.destination);
    tone.start();
    tone.stop(context.currentTime + 0.25);
  } catch {
    // Blocked: the order still shows on the screen.
  }
}
