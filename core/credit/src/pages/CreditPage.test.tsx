// Feature: responsive layout — the credit layout is a CSS class (collapses on a phone), not inline style.
import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { CreditPage } from './CreditPage';

vi.mock('@inventory-platform/routing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/routing')>()),
  usePageGuide: vi.fn(),
}));
vi.mock('@inventory-platform/session', () => ({
  useNotify: { error: vi.fn(), success: vi.fn() },
}));
vi.mock('../queries/hooks', () => ({
  useCreditAccountsQuery: () => ({ data: [], isLoading: false, isError: false, error: null }),
  useCreditEntriesQuery: () => ({ data: undefined }),
  useChargeMutation: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useSettlementMutation: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));

describe('<CreditPage>', () => {
  it('lays the parties and the actions out with a class, without a style attribute', () => {
    const { container } = render(<CreditPage />);
    const layout = container.querySelector('[class*="creditLayout"]');
    expect(layout).not.toBeNull();
    expect(layout).not.toHaveAttribute('style');
  });
});
