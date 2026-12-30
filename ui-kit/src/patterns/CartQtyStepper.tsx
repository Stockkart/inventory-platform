import { useEffect, useRef, useState } from 'react';
import { QtyStepper } from './QtyStepper';

export interface CartQtyStepperProps {
  value: number;
  onDecrement: () => void;
  onIncrement: () => void;
  onCommit: (newQty: number) => void | Promise<void>;
  /** Enter committed (as opposed to leaving the field); e.g. the page returns focus to its scan box. */
  onEnterCommit?: () => void;
  /** DOM id of the number field, so a page shortcut can focus it. */
  inputId?: string;
  disabled?: boolean;
}

/** Quantity stepper with draft/commit behavior for cart line edits. */
export function CartQtyStepper({
  value,
  onDecrement,
  onIncrement,
  onCommit,
  onEnterCommit,
  inputId,
  disabled,
}: CartQtyStepperProps) {
  const [draft, setDraft] = useState(String(value));

  // Also after a save (disabled ends): it may have changed another line and left this value as it was.
  useEffect(() => {
    setDraft(String(value));
  }, [value, disabled]);

  const committing = useRef(false);

  const commit = async () => {
    // Enter commits and then blurs, which would save the same change again.
    if (committing.current) return;
    const qty = Number(draft);
    if (!Number.isFinite(qty) || qty <= 0 || qty === value) {
      setDraft(String(value));
      return;
    }
    committing.current = true;
    try {
      await onCommit(qty);
    } catch {
      setDraft(String(value));
    } finally {
      committing.current = false;
    }
  };

  return (
    <QtyStepper
      value={draft}
      disabled={disabled}
      onDecrement={onDecrement}
      onIncrement={onIncrement}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => void commit()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          void Promise.resolve(commit()).then(() => onEnterCommit?.());
          e.currentTarget.blur();
        }
      }}
      inputProps={{ id: inputId, min: 1, onFocus: (e) => e.currentTarget.select() }}
    />
  );
}
