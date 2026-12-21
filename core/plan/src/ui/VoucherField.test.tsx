import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { VoucherField } from './VoucherField';

vi.mock('../queries/hooks', () => ({
  useValidateVoucherMutation: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));

describe('VoucherField', () => {
  it('renders the code input and enables Apply once a code is typed', () => {
    render(<VoucherField applied={[]} onApply={vi.fn()} onRemove={vi.fn()} />);
    const apply = screen.getByRole('button', { name: 'Apply' });
    expect(apply).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Voucher code'), { target: { value: 'SAVE10' } });
    expect(apply).toBeEnabled();
  });

  it('lists applied codes with a remove control', () => {
    render(<VoucherField applied={['SAVE10']} onApply={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Remove voucher SAVE10' })).toBeInTheDocument();
  });
});
