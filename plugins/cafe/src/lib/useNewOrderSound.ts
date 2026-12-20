import { useEffect, useRef, useState } from 'react';

/**
 * A short beep when the number of waiting orders goes up. Browsers only allow sound after a
 * click, so it stays off until the cashier turns it on.
 */
export function useNewOrderSound(waiting: number | undefined) {
  const [enabled, setEnabled] = useState(false);
  const previous = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (
      enabled &&
      waiting !== undefined &&
      previous.current !== undefined &&
      waiting > previous.current
    ) {
      beep();
    }
    previous.current = waiting;
  }, [waiting, enabled]);

  return { soundOn: enabled, setSoundOn: setEnabled };
}

function beep() {
  try {
    const context = new AudioContext();
    const tone = context.createOscillator();
    tone.frequency.value = 880;
    tone.connect(context.destination);
    tone.start();
    tone.stop(context.currentTime + 0.25);
    tone.onended = () => void context.close();
  } catch {
    // No audio device or blocked: the order still shows on the screen.
  }
}
