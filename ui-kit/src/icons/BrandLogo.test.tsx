import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BrandLogo } from './BrandLogo';

describe('BrandLogo', () => {
  it('is one image named StockKart', () => {
    render(<BrandLogo />);
    expect(screen.getByRole('img', { name: 'StockKart' })).toBeInTheDocument();
  });

  it('keeps the caller class for size and colour', () => {
    render(<BrandLogo variant="mark" className="sized" />);
    expect(screen.getByRole('img', { name: 'StockKart' })).toHaveClass('sized');
  });

  it('draws a different logo for the wordmark and the mark', () => {
    const { rerender } = render(<BrandLogo variant="wordmark" />);
    const wordmark = screen.getByRole('img').className;
    rerender(<BrandLogo variant="mark" />);
    expect(screen.getByRole('img').className).not.toBe(wordmark);
  });
});
