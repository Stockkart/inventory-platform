import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'stockkart.cafe.orderSound';

function readChoice(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

function saveChoice(on: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    // Private mode or blocked storage: it works now and is forgotten next time.
  }
}

/**
 * A short beep when the number of waiting orders goes up. The cashier's choice is kept in this
 * browser, so it is still on when they come back to the screen. Browsers only allow sound after
 * a tap, so the tap that turns it on creates and resumes the one shared AudioContext (iPad and
 * Safari keep a context made later, outside a tap, suspended). When the choice comes back from
 * storage there was no such tap yet, so the first tap or key press on the page does it.
 */
export function useNewOrderSound(waiting: number | undefined) {
  const [enabled, setEnabled] = useState(readChoice);
  const previous = useRef<number | undefined>(undefined);
  const context = useRef<AudioContext | null>(null);

  const startContext = useCallback(() => {
    try {
      context.current ??= new AudioContext();
      void context.current.resume();
    } catch {
      // No audio device: the order still shows on the screen.
    }
  }, []);

  const setSoundOn = useCallback(
    (on: boolean) => {
      if (on) startContext();
      saveChoice(on);
      setEnabled(on);
    },
    [startContext],
  );

  useEffect(() => {
    if (!enabled || context.current) return;
    const unlock = () => startContext();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [enabled, startContext]);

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
