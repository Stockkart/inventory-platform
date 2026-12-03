import { useEffect, useRef, useState } from 'react';

/**
 * Seconds left before `onDone` runs, counting down once per second while `active`. Starts from
 * `seconds` each time it becomes active; `onDone` runs once at zero.
 */
export function useRedirectCountdown(seconds: number, active: boolean, onDone: () => void): number {
  const [left, setLeft] = useState(seconds);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!active) {
      setLeft(seconds);
      return undefined;
    }
    let remaining = seconds;
    setLeft(remaining);
    const timer = window.setInterval(() => {
      remaining -= 1;
      setLeft(remaining);
      if (remaining <= 0) {
        window.clearInterval(timer);
        done.current();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [active, seconds]);

  return left;
}
