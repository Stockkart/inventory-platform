/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RecipeEditor } from './RecipeEditor';
import type { CafeRecipe } from '../types/recipes';

const api = vi.hoisted(() => ({ list: vi.fn(), save: vi.fn(), remove: vi.fn() }));
const suggest = vi.hoisted(() => vi.fn());
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../api/cafe-recipes.api', () => ({ cafeRecipesApi: api }));
vi.mock('@inventory-platform/session', () => ({ useNotify: notify }));
vi.mock('@inventory-platform/product', () => ({ productApi: { suggest } }));

const cheese: CafeRecipe = {
  target: 'extra:toppings=cheese',
  kind: 'EXTRA',
  groupName: 'Toppings',
  optionName: 'Cheese',
  status: 'MISSING',
  noIngredients: false,
  lines: [],
};
const pizzaLarge: CafeRecipe = {
  target: 'menu:pizza@large',
  kind: 'PORTION',
  dishName: 'Pizza',
  portionName: 'Large',
  status: 'SET',
  noIngredients: false,
  lines: [{ productId: 'p-flour', name: 'Flour', baseUnit: 'GMS', quantity: 200 }],
};

function renderEditor(recipe: CafeRecipe, onClose = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <RecipeEditor recipe={recipe} onClose={onClose} />
    </QueryClientProvider>,
  );
  return onClose;
}

async function addIngredient(term: string, buttonName: string) {
  fireEvent.change(screen.getByLabelText('Find ingredient'), { target: { value: term } });
  fireEvent.click(await screen.findByRole('button', { name: buttonName }));
}

describe('RecipeEditor', () => {
  beforeEach(() => {
    suggest.mockResolvedValue([
      { id: 'p-cheese', name: 'Mozzarella', baseUnit: 'GMS' },
      { id: 'p-rice', name: 'Rice', baseUnit: 'KGS' },
    ]);
    api.save.mockResolvedValue({ ...cheese, status: 'SET' });
    api.remove.mockResolvedValue(undefined);
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('savingARecipeSendsWholeNumberQuantities', async () => {
    const onClose = renderEditor(cheese);
    await addIngredient('moz', 'Add Mozzarella (g)');
    fireEvent.change(screen.getByLabelText('Amount of Mozzarella (g)'), {
      target: { value: '40' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save recipe' }));

    await waitFor(() =>
      expect(api.save).toHaveBeenCalledWith({
        target: 'extra:toppings=cheese',
        noIngredients: false,
        lines: [{ productId: 'p-cheese', quantity: 40 }],
      }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('removes a line before saving', async () => {
    renderEditor(pizzaLarge);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Flour' }));
    await addIngredient('moz', 'Add Mozzarella (g)');
    fireEvent.change(screen.getByLabelText('Amount of Mozzarella (g)'), {
      target: { value: '90' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save recipe' }));
    await waitFor(() =>
      expect(api.save).toHaveBeenCalledWith({
        target: 'menu:pizza@large',
        noIngredients: false,
        lines: [{ productId: 'p-cheese', quantity: 90 }],
      }),
    );
  });

  it('saves "No ingredients to track" with no lines', async () => {
    renderEditor(pizzaLarge);
    fireEvent.click(screen.getByLabelText('No ingredients to track'));
    fireEvent.click(screen.getByRole('button', { name: 'Save recipe' }));
    await waitFor(() =>
      expect(api.save).toHaveBeenCalledWith({
        target: 'menu:pizza@large',
        noIngredients: true,
        lines: [],
      }),
    );
  });

  it('unitRefusalShowsTheApiMessage', async () => {
    const message =
      'Rice is counted in KGS; recipes need g, ml or pcs. Register it again in g (buy it as a pack of 1000).';
    api.save.mockRejectedValue(new Error(message));
    const onClose = renderEditor(cheese);
    await addIngredient('ri', 'Add Rice (kgs)');
    fireEvent.change(screen.getByLabelText('Amount of Rice (kgs)'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save recipe' }));

    expect(await screen.findByText(message)).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('deletes a saved recipe after asking', async () => {
    const onClose = renderEditor(pizzaLarge);
    fireEvent.click(screen.getByRole('button', { name: 'Delete recipe' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith('menu:pizza@large'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('offers no delete for a slot without a recipe', () => {
    renderEditor(cheese);
    expect(screen.queryByRole('button', { name: 'Delete recipe' })).toBeNull();
  });
});
