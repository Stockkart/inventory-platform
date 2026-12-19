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

  it('number input with negative min does not default inputMode', () => {
    render(<Input type="number" min={-100} aria-label="Disc" />);
    expect(screen.getByLabelText('Disc')).not.toHaveAttribute('inputmode');
  });

  it('number input with min 0 still defaults to decimal', () => {
    render(<Input type="number" min={0} aria-label="Qty0" />);
    expect(screen.getByLabelText('Qty0')).toHaveAttribute('inputmode', 'decimal');
  });

  it('text input has no inputMode', () => {
    render(<Input type="text" aria-label="Name" />);
    expect(screen.getByLabelText('Name')).not.toHaveAttribute('inputmode');
  });
});
