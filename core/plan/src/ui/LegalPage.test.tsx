import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { REFUND_POLICY } from '../model/legal';
import { LegalPage } from './LegalPage';

// The marketing header reads the theme and session; this test is about the page body.
vi.mock('./Header', () => ({ Header: () => null }));

describe('LegalPage', () => {
  it('shows the title, every section and the support contact', () => {
    render(
      <MemoryRouter>
        <LegalPage document={REFUND_POLICY} />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: REFUND_POLICY.title }),
    ).toBeInTheDocument();
    for (const section of REFUND_POLICY.sections) {
      expect(screen.getByRole('heading', { level: 2, name: section.title })).toBeInTheDocument();
    }
    expect(screen.getByRole('link', { name: 'stockkartofficial@gmail.com' })).toHaveAttribute(
      'href',
      'mailto:stockkartofficial@gmail.com',
    );
    expect(screen.getByRole('link', { name: '+91-9828606899' })).toHaveAttribute(
      'href',
      'tel:+919828606899',
    );
  });
});
