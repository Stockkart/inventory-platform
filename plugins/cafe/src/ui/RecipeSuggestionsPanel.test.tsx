/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RecipeSuggestionsPanel } from './RecipeSuggestionsPanel';
import type { CafeRecipeSuggestion } from '../types/recipes';

const api = vi.hoisted(() => ({
  suggestions: vi.fn(),
  acceptSuggestion: vi.fn(),
  ignoreSuggestion: vi.fn(),
}));
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../api/cafe-recipes.api', () => ({ cafeRecipesApi: api }));
vi.mock('@inventory-platform/session', () => ({ useNotify: notify }));
vi.mock('@inventory-platform/product', () => ({ productApi: { suggest: vi.fn() } }));

const potato: CafeRecipeSuggestion = {
  productId: 'p-potato',
  name: 'Potato',
  baseUnit: 'GMS',
  openingCountId: 'c1',
  closingCountId: 'c2',
  from: '2026-12-01T10:00:00Z',
  to: '2026-12-20T10:00:00Z',
  realUse: 5000,
  expected: 10000,
  ratio: 0.5,
  plates: 50,
  recipeCount: 2,
  note: 'Potato is used in 2 recipes; the gap may come from any of them',
  lines: [
    {
      target: 'menu:fries@large',
      kind: 'PORTION',
      dishName: 'Fries',
      portionName: 'Large',
      current: 200,
      suggested: 100,
    },
    {
      target: 'extra:sides=wedges',
      kind: 'EXTRA',
      groupName: 'Sides',
      optionName: 'Wedges',
      current: 150,
      suggested: 75,
    },
  ],
};

const onion: CafeRecipeSuggestion = {
  ...potato,
  productId: 'p-onion',
  name: 'Onion',
  realUse: 1300,
  expected: 1000,
  recipeCount: 1,
  note: null,
  lines: [
    {
      target: 'menu:salad',
      kind: 'PORTION',
      dishName: 'Salad',
      current: 40,
      suggested: 50,
    },
  ],
};

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <RecipeSuggestionsPanel />
    </QueryClientProvider>,
  );
}

describe('RecipeSuggestionsPanel', () => {
  beforeEach(() => {
    api.suggestions.mockResolvedValue({ suggestions: [potato, onion] });
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('showsEachRecipeWithItsOwnSuggestedAmount', async () => {
    renderPanel();
    const card = await screen.findByRole('listitem', { name: 'Potato' });
    expect(within(card).getByText('Potato: recipe 10000 g, real use ~5000 g')).toBeTruthy();
    const fries = within(card).getByRole('listitem', { name: 'Fries · Large' });
    expect(within(fries).getByText('Now 200 g, suggested 100 g')).toBeTruthy();
    const wedges = within(card).getByRole('listitem', { name: 'Sides: Wedges' });
    expect(within(wedges).getByText('Now 150 g, suggested 75 g')).toBeTruthy();
  });

  it('multiRecipeIngredientShowsTheSharedGapNote', async () => {
    renderPanel();
    const potatoCard = await screen.findByRole('listitem', { name: 'Potato' });
    expect(
      within(potatoCard).getByText(
        'Potato is used in 2 recipes; the gap may come from any of them',
      ),
    ).toBeTruthy();
    const onionCard = screen.getByRole('listitem', { name: 'Onion' });
    expect(within(onionCard).queryByText(/the gap may come from/)).toBeNull();
  });

  it('acceptSendsOnlyThatRecipe', async () => {
    api.acceptSuggestion.mockResolvedValue({
      target: 'extra:sides=wedges',
      kind: 'EXTRA',
      groupName: 'Sides',
      optionName: 'Wedges',
      status: 'SET',
      noIngredients: false,
      lines: [{ productId: 'p-potato', name: 'Potato', baseUnit: 'GMS', quantity: 75 }],
    });
    renderPanel();
    fireEvent.click(await screen.findByRole('button', { name: 'Accept Sides: Wedges' }));
    await waitFor(() => expect(api.acceptSuggestion).toHaveBeenCalledTimes(1));
    expect(api.acceptSuggestion).toHaveBeenCalledWith({
      countId: 'c2',
      target: 'extra:sides=wedges',
      productId: 'p-potato',
    });
    await waitFor(() =>
      expect(notify.success).toHaveBeenCalledWith('Sides: Wedges now uses Potato 75 g'),
    );
    expect(api.ignoreSuggestion).not.toHaveBeenCalled();
  });

  it('ignoreHidesOnlyThatRecipeLine', async () => {
    api.ignoreSuggestion.mockResolvedValue(undefined);
    renderPanel();
    fireEvent.click(await screen.findByRole('button', { name: 'Ignore Fries · Large' }));
    api.suggestions.mockResolvedValue({
      suggestions: [{ ...potato, lines: [potato.lines[1]] }, onion],
    });
    await waitFor(() =>
      expect(screen.queryByRole('listitem', { name: 'Fries · Large' })).toBeNull(),
    );
    expect(api.ignoreSuggestion).toHaveBeenCalledWith({
      countId: 'c2',
      target: 'menu:fries@large',
      productId: 'p-potato',
    });
    expect(screen.getByRole('listitem', { name: 'Sides: Wedges' })).toBeTruthy();
    expect(screen.getByRole('listitem', { name: 'Salad' })).toBeTruthy();
  });

  it('apiRefusalMessageIsShown', async () => {
    api.acceptSuggestion.mockRejectedValueOnce(
      new Error('This suggestion is no longer shown. Reload the suggestions.'),
    );
    renderPanel();
    const accept = await screen.findByRole('button', { name: 'Accept Salad' });
    fireEvent.click(accept);
    const row = screen.getByRole('listitem', { name: 'Salad' });
    expect(
      await within(row).findByText('This suggestion is no longer shown. Reload the suggestions.'),
    ).toBeTruthy();
    // Still retryable: the button is enabled and a second press sends again.
    await waitFor(() => expect((accept as HTMLButtonElement).disabled).toBe(false));
    api.acceptSuggestion.mockResolvedValueOnce({
      target: 'menu:salad',
      kind: 'PORTION',
      dishName: 'Salad',
      status: 'SET',
      noIngredients: false,
      lines: [{ productId: 'p-onion', name: 'Onion', baseUnit: 'GMS', quantity: 50 }],
    });
    fireEvent.click(accept);
    await waitFor(() => expect(api.acceptSuggestion).toHaveBeenCalledTimes(2));
  });

  it('emptyStateExplainsTheConditions', async () => {
    api.suggestions.mockResolvedValue({ suggestions: [] });
    renderPanel();
    expect(await screen.findByText('No suggestions right now')).toBeTruthy();
    const text = screen.getByText(/two stock counts/).textContent ?? '';
    expect(text).toContain('at least 20 plates');
    expect(text).toContain('more than 15%');
    expect(text).toContain('without a recipe');
    expect(text).toContain('until a newer count of the ingredient');
    expect(text).toContain("before the shop's first recipe");
  });

  it('refusalReloadsTheSuggestions', async () => {
    api.ignoreSuggestion.mockRejectedValueOnce(
      new Error('This recipe was removed. Reload the suggestions.'),
    );
    renderPanel();
    fireEvent.click(await screen.findByRole('button', { name: 'Ignore Salad' }));
    const row = screen.getByRole('listitem', { name: 'Salad' });
    expect(
      await within(row).findByText('This recipe was removed. Reload the suggestions.'),
    ).toBeTruthy();
    await waitFor(() => expect(api.suggestions).toHaveBeenCalledTimes(2));
  });

  it('acceptRefusalAlsoReloadsTheSuggestions', async () => {
    api.acceptSuggestion.mockRejectedValueOnce(
      new Error('This suggestion is no longer shown. Reload the suggestions.'),
    );
    renderPanel();
    fireEvent.click(await screen.findByRole('button', { name: 'Accept Salad' }));
    await waitFor(() => expect(api.suggestions).toHaveBeenCalledTimes(2));
  });

  it('busyReloadKeepsTheCards', async () => {
    api.acceptSuggestion.mockResolvedValue({
      target: 'menu:salad',
      kind: 'PORTION',
      dishName: 'Salad',
      status: 'SET',
      noIngredients: false,
      lines: [{ productId: 'p-onion', name: 'Onion', baseUnit: 'GMS', quantity: 50 }],
    });
    renderPanel();
    fireEvent.click(await screen.findByRole('button', { name: 'Accept Salad' }));
    api.suggestions.mockRejectedValue(new Error('Analytics are busy. Try again in a minute.'));
    expect(await screen.findByText('Analytics are busy. Try again in a minute.')).toBeTruthy();
    expect(screen.getByRole('listitem', { name: 'Potato' })).toBeTruthy();
  });
});
