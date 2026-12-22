import { forwardRef } from 'react';
import type { InputHTMLAttributes } from 'react';
import { cn } from '../utils/cn';
import styles from './forms.module.css';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
  readOnlyStyle?: boolean;
  /** Select the whole value on focus, so typing replaces it (amount and quantity fields). */
  selectOnFocus?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { hasError, readOnlyStyle, selectOnFocus, className, readOnly, onFocus, ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      onFocus={(e) => {
        if (selectOnFocus) e.currentTarget.select();
        onFocus?.(e);
      }}
      className={cn(
        styles.control,
        readOnlyStyle || readOnly ? styles.controlReadOnly : undefined,
        hasError && styles.controlError,
        className,
      )}
      readOnly={readOnly}
      aria-invalid={hasError || undefined}
      {...rest}
      // Phone keyboards: a decimal pad for number fields unless the caller picked one. The iOS
      // decimal pad has no minus key, so fields that accept negatives keep the default keyboard.
      inputMode={
        rest.inputMode ??
        (rest.type === 'number' && !(Number(rest.min) < 0) ? 'decimal' : undefined)
      }
    />
  );
});
