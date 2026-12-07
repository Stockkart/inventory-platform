import { forwardRef, type ChangeEvent, type InputHTMLAttributes } from 'react';
import { cn } from '../utils/cn';
import { Input } from './Input';
import { InputGroup, inputGroupClasses } from './InputGroup';

/** How many digits an Indian mobile number has after the country code. */
export const INDIAN_MOBILE_DIGITS = 10;

/** Keeps the digits of what was typed, dropping a leading 91 / +91 someone pasted, up to 10. */
export function toIndianMobileDigits(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.length > INDIAN_MOBILE_DIGITS && digits.startsWith('91')) {
    digits = digits.slice(2);
  }
  return digits.slice(0, INDIAN_MOBILE_DIGITS);
}

/** Ten digits starting 6–9, the range Indian mobile numbers are issued in. */
export function isIndianMobile(digits: string): boolean {
  return /^[6-9]\d{9}$/.test(digits);
}

export interface PhoneInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  /** The 10 digits (or fewer while typing); never the country code. */
  value: string;
  onChange: (digits: string) => void;
  hasError?: boolean;
}

/**
 * An Indian mobile number: a fixed "+91" on the left and exactly ten digits on the right. Only
 * digits get in (the value is trimmed to ten in onChange rather than by maxLength, which would
 * count the letters and spaces someone types before they are dropped), and a pasted
 * "+91 98765 43210" lands as the ten digits. Validate with
 * {@link isIndianMobile} before submitting.
 */
export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(function PhoneInput(
  { value, onChange, hasError, className, disabled, ...rest },
  ref,
) {
  return (
    <InputGroup hasError={hasError} className={className}>
      <span className={inputGroupClasses.prefix} aria-hidden="true">
        +91
      </span>
      <Input
        ref={ref}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        pattern="[6-9][0-9]{9}"
        value={value}
        disabled={disabled}
        onChange={(e: ChangeEvent<HTMLInputElement>) =>
          onChange(toIndianMobileDigits(e.target.value))
        }
        onPaste={(e) => {
          const text = e.clipboardData.getData('text');
          if (text) {
            e.preventDefault();
            onChange(toIndianMobileDigits(text));
          }
        }}
        className={cn(inputGroupClasses.main)}
        {...rest}
      />
    </InputGroup>
  );
});
