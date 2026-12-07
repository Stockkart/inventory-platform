import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PhoneInput, isIndianMobile, toIndianMobileDigits } from './PhoneInput';

/** A fixed +91 and ten digits: nothing else gets in, and pasted country codes are dropped. */
function Harness({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return <PhoneInput aria-label="Phone" value={value} onChange={setValue} />;
}

afterEach(cleanup);

describe('PhoneInput', () => {
  it('shows a fixed +91 and keeps only digits, at most ten', () => {
    render(<Harness />);
    expect(screen.getByText('+91')).toBeInTheDocument();
    const input = screen.getByLabelText('Phone');
    fireEvent.change(input, { target: { value: '98a76-5 43210999' } });
    expect(input).toHaveValue('9876543210');
    expect(input).toHaveAttribute('inputmode', 'numeric');
  });

  it('drops a pasted country code', () => {
    render(<Harness />);
    const input = screen.getByLabelText('Phone');
    fireEvent.paste(input, { clipboardData: { getData: () => '+91 98765 43210' } });
    expect(input).toHaveValue('9876543210');
  });
});

describe('phone helpers', () => {
  it('normalises typed numbers to the ten digits', () => {
    expect(toIndianMobileDigits('+91 98765 43210')).toBe('9876543210');
    expect(toIndianMobileDigits('919876543210')).toBe('9876543210');
    expect(toIndianMobileDigits('9198765')).toBe('9198765');
    expect(toIndianMobileDigits('abc')).toBe('');
  });

  it('accepts only ten digits starting 6 to 9', () => {
    expect(isIndianMobile('9876543210')).toBe(true);
    expect(isIndianMobile('6000000000')).toBe(true);
    expect(isIndianMobile('5876543210')).toBe(false);
    expect(isIndianMobile('987654321')).toBe(false);
    expect(isIndianMobile('98765432101')).toBe(false);
  });
});
