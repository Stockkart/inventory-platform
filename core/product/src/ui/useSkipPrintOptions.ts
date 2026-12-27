import { useEffect, useRef, useState } from 'react';
import { getSkipPrintOptions, useNotify } from '@inventory-platform/session';
import type { PrinterType } from '../api/endpoints';

interface SkipPrintOptionsArgs {
  isOpen: boolean;
  /** `undefined` while loading, `null` when it could not be read. */
  shopDefault: PrinterType | null | undefined;
  /** A share is waiting for a fresh tap, which needs the box on screen. */
  tapPending: boolean;
  documentLabel: string;
  /** Prints with the shop default; resolves `false` when it failed. */
  print: () => Promise<boolean>;
}

/**
 * Prints as soon as the print box opens, without showing it, when this device asked for that.
 * The box still shows for dot matrix (its bridge checks live there), when the shop default cannot
 * be read, and after a failure so it can be tried again.
 */
export function useSkipPrintOptions({
  isOpen,
  shopDefault,
  tapPending,
  documentLabel,
  print,
}: SkipPrintOptionsArgs): { hidden: boolean } {
  const [failed, setFailed] = useState(false);
  const started = useRef(false);
  const skip = isOpen && getSkipPrintOptions();
  const usable = shopDefault !== null && shopDefault !== 'DOT_MATRIX';

  useEffect(() => {
    if (!isOpen) {
      started.current = false;
      setFailed(false);
      return;
    }
    if (!skip || !usable || shopDefault === undefined || started.current) return;
    started.current = true;
    useNotify.info(`Preparing ${documentLabel.toLowerCase()}…`);
    void print().then((ok) => {
      if (!ok) setFailed(true);
    });
  }, [isOpen, skip, usable, shopDefault, documentLabel, print]);

  return { hidden: skip && usable && !failed && !tapPending };
}
