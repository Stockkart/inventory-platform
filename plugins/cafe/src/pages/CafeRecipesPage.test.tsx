/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CafeRecipesPage } from './CafeRecipesPage';
import type { CafeRecipe } from '../types/recipes';

const api = vi.hoisted(() => ({
  list: vi.fn(),
  save: vi.fn(),
  remove: vi.fn(),
  suggestions: vi.fn(),
  acceptSuggestion: vi.fn(),
  ignoreSuggestion: vi.fn(),
}));
const session = vi.hoisted(() => ({ canApprove: true }));
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../api/cafe-recipes.api', () => ({ cafeRecipesApi: api }));
vi.mock('@inventory-platform/session', () => ({
  useNotify: notify,
  useAuthStore: () => ({ user: { shopId: 'shop-1' } }),
  useShopAccessStore: (select: (s: { byShopId: Record<string, unknown> }) => unknown) =>
    select({ byShopId: { 'shop-1': { stockCorrection: { canApprove: session.canApprove } } } }),
}));
vi.mock('@inventory-platform/product', () => ({ productApi: { suggest: vi.fn() } }));

const pizzaLarge: CafeRecipe = {
  target: 'menu:pizza@large',
  kind: 'PORTION',
  dishName: 'Pizza',
  portionName: 'Large',
  status: 'SET',
  noIngredients: false,
  lines: [{ productId: 'p-flour', name: 'Flour', baseUnit: 'GMS', quantity: 200 }],
};
const thinCrust: CafeRecipe = {
  target: 'extra:crust=thin',
  kind: 'EXTRA',
  groupName: 'Crust',
  optionName: 'Thin',
  status: 'NO_INGREDIENTS',
  noIngredients: true,
  lines: [],
};
const cheese: CafeRecipe = {
  target: 'extra:toppings=cheese',
  kind: 'EXTRA',
  groupName: 'Toppings',
  optionName: 'Cheese',
  status: 'MISSING',
  noIngredients: false,
  lines: [],
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <CafeRecipesPage />
    </QueryClientProvider>,
  );
}

describe('CafeRecipesPage', () => {
  beforeEach(() => {
    session.canApprove = true;
    api.suggestions.mockResolvedValue({ suggestions: [] });
    api.list.mockImplementation(async (missing: boolean) => ({
      entries: missing ? [cheese] : [pizzaLarge, thinCrust, cheese],
      missingCount: 1,
    }));
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('listShowsMissingRecipeFilter', async () => {
    renderPage();
    expect(await screen.findByText('Pizza · Large')).toBeTruthy();
    expect(screen.getByText('1 missing')).toBeTruthy();

    fireEvent.click(screen.getByLabelText('Missing recipe only'));

    await waitFor(() => expect(api.list).toHaveBeenLastCalledWith(true));
    await waitFor(() => expect(screen.queryByText('Pizza · Large')).toBeNull());
    expect(screen.getByText('Toppings: Cheese')).toBeTruthy();
  });

  it('noIngredientsMarkCountsAsHavingARecipe', async () => {
    renderPage();
    const thin = await screen.findByRole('listitem', { name: 'Crust: Thin' });
    expect(within(thin).getByText('No ingredients to track')).toBeTruthy();
    expect(within(thin).queryByText('Missing recipe')).toBeNull();
    const missing = screen.getByRole('listitem', { name: 'Toppings: Cheese' });
    expect(within(missing).getByText('Missing recipe')).toBeTruthy();
  });

  it('shows what a set recipe uses, in its base unit', async () => {
    renderPage();
    const pizza = await screen.findByRole('listitem', { name: 'Pizza · Large' });
    expect(within(pizza).getByText('Flour 200 g')).toBeTruthy();
  });

  it('shows the API refusal when the list cannot be read', async () => {
    api.list.mockRejectedValue(new Error('Only the owner or a manager can see or change recipes'));
    renderPage();
    expect(
      await screen.findByText('Only the owner or a manager can see or change recipes'),
    ).toBeTruthy();
  });

  it('suggestionsTabLoadsOnlyWhenOpened', async () => {
    renderPage();
    await screen.findByText('Pizza · Large');
    expect(api.suggestions).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('tab', { name: 'Suggestions' }));
    expect(await screen.findByText('No suggestions right now')).toBeTruthy();
    expect(api.suggestions).toHaveBeenCalledTimes(1);
  });

  it('suggestionsHiddenFromCashiers', async () => {
    session.canApprove = false;
    renderPage();
    await screen.findByText('Pizza · Large');
    expect(screen.queryByRole('tab', { name: 'Suggestions' })).toBeNull();
    expect(api.suggestions).not.toHaveBeenCalled();
  });
});
