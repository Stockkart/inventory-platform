import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { KeyStrip } from './KeyStrip';
import { KeyChips } from './KeyChips';

describe('KeyStrip', () => {
  it('renders one chip group and label per item', () => {
    render(
      <KeyStrip
        items={[
          { keys: ['F8'], label: 'Payment' },
          { keys: ['Alt', 'C'], label: 'Customer' },
        ]}
      />,
    );
    const strip = screen.getByRole('toolbar', { name: 'Page keys' });
    expect(strip).toBeInTheDocument();
    expect(strip.querySelectorAll('kbd')).toHaveLength(3);
    expect(screen.getByText('Payment')).toBeInTheDocument();
    expect(screen.getByText('Customer')).toBeInTheDocument();
  });

  it('renders nothing without items', () => {
    const { container } = render(<KeyStrip items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('KeyChips', () => {
  it('joins segments with + and alternatives with or', () => {
    const { container } = render(<KeyChips alternatives={[['Ctrl', 'K'], ['/']]} />);
    expect(container.textContent).toBe('Ctrl+Kor/');
    expect(container.querySelectorAll('kbd')).toHaveLength(3);
  });
});
