import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TERMS_ACCEPTANCE_SENTENCE } from '../checkout/payButton';
import { TermsAgreement } from './TermsAgreement';

function box() {
  return screen.getByRole('checkbox', { name: /I agree to the/ });
}

describe('TermsAgreement', () => {
  it('shows an unticked agreement that says payments are final', () => {
    render(<TermsAgreement checked={false} onChange={vi.fn()} />);
    expect(box()).not.toBeChecked();
    expect(box()).toHaveAccessibleName(expect.stringContaining(TERMS_ACCEPTANCE_SENTENCE));
  });

  it('links the Terms and the Refund Policy in a new tab', () => {
    render(<TermsAgreement checked={false} onChange={vi.fn()} />);
    const terms = screen.getByRole('link', { name: 'Terms' });
    const refund = screen.getByRole('link', { name: 'Refund Policy' });
    expect(terms).toHaveAttribute('href', '/terms');
    expect(refund).toHaveAttribute('href', '/refund-policy');
    for (const link of [terms, refund]) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link.getAttribute('rel')).toContain('noopener');
    }
  });

  it('reports ticking and unticking', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<TermsAgreement checked={false} onChange={onChange} />);
    await userEvent.click(box());
    expect(onChange).toHaveBeenLastCalledWith(true);
    rerender(<TermsAgreement checked onChange={onChange} />);
    await userEvent.click(box());
    expect(onChange).toHaveBeenLastCalledWith(false);
  });

  it('opening a policy link does not tick the box', async () => {
    const onChange = vi.fn();
    render(<TermsAgreement checked={false} onChange={onChange} />);
    fireEvent.click(screen.getByRole('link', { name: 'Terms' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
