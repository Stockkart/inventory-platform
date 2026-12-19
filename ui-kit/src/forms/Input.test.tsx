import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Input } from './Input';

afterEach(cleanup);

describe('Input inputMode', () => {
  it('number input defaults inputMode to decimal', () => {
    render(<Input type="number" aria-label="Qty" />);
    expect(screen.getByLabelText('Qty')).toHaveAttribute('inputmode', 'decimal');
  });

  it('explicit inputMode wins', () => {
    render(<Input type="number" inputMode="numeric" aria-label="Qty" />);
    expect(screen.getByLabelText('Qty')).toHaveAttribute('inputmode', 'numeric');
  });

  it('text input has no inputMode', () => {
    render(<Input type="text" aria-label="Name" />);
    expect(screen.getByLabelText('Name')).not.toHaveAttribute('inputmode');
  });
});
