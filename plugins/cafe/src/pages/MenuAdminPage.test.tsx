/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { MenuItem, ShopMenu } from '../types/menu';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MenuAdminPage } from './MenuAdminPage';

/**
 * These tests drive the rendered page: the dish list, and the panel a dish is edited in
 * (cafe menu-tables M1).
 *
 * The behaviour under test is the dirty check, and it cannot be reached through a pure helper:
 * what breaks is whether the Save button is enabled after a cashier edits a portion. Adding the
 * `department` field shipped exactly this bug once — the field was editable, the comparison
 * ignored it, and Save stayed grey over an edit the cashier could see on screen. Portions are the
 * same shape of change, so the assertion is made against the real button's real disabled state.
 *
 * Only the two boundaries are mocked: the HTTP module and the session store. Neither takes part
 * in the comparison, so an assertion here still fails if `normalizeSectionsForCompare` forgets
 * `rates` — the temporary-deletion check was run to confirm that.
 */

const menuGet = vi.fn();
const menuPut = vi.fn();
const setAvailability = vi.fn();
const access = vi.hoisted(() => ({
  canApprove: true,
  loaded: true,
  error: null as string | null,
  fetchAccess: vi.fn(),
}));
const notifyError = vi.fn();
const catalogGet = vi.fn();

const uploadPhoto = vi.fn();

// jsdom cannot decode a picture, so the shrink step hands the file on.
vi.mock('@inventory-platform/product', () => ({
  compressInvoiceImage: async (file: File) => file,
  pickedImageProblem: () => null,
}));

vi.mock('@inventory-platform/product/api', () => ({
  shopMenuApi: {
    get: (...args: unknown[]) => menuGet(...args),
    put: (...args: unknown[]) => menuPut(...args),
    setAvailability: (...args: unknown[]) => setAvailability(...args),
    uploadPhoto: (...args: unknown[]) => uploadPhoto(...args),
    photoBlob: async () => new Blob(['x']),
  },
  sellCatalogApi: { get: (...args: unknown[]) => catalogGet(...args) },
}));

vi.mock('@inventory-platform/session', () => ({
  useNotify: { success: vi.fn(), error: (...args: unknown[]) => notifyError(...args) },
  useAuthStore: () => ({ user: { shopId: 'shop-1' } }),
  useShopAccessStore: (select: (s: Record<string, unknown>) => unknown) =>
    select({
      byShopId: access.loaded
        ? { 'shop-1': { stockCorrection: { canApprove: access.canApprove } } }
        : {},
      error: access.error,
      fetchAccess: access.fetchAccess,
    }),
  useVerticalSchemaStore: (select: (s: { fetchShopSchema: unknown }) => unknown) =>
    select({ fetchShopSchema: async () => ({ verticalId: 'cafe' }) }),
}));

function savedMenu(items: MenuItem[]): ShopMenu {
  return {
    revision: 3,
    sections: [{ id: 's1', title: 'Mains', sortOrder: 0, items }],
  };
}

const portionedItem: MenuItem = {
  id: 'm1',
  name: 'Chicken Biryani',
  sellingPrice: null,
  sellMode: 'menu',
  available: true,
  rates: [
    { id: 'half', name: 'Half', price: 180 },
    { id: 'full', name: 'Full', price: 320 },
  ],
};

const plainItem: MenuItem = {
  id: 'm2',
  name: 'Masala Chai',
  sellingPrice: 30,
  sellMode: 'menu',
  available: true,
};

function saveButton(): HTMLButtonElement {
  // Re-queried on every call: the panel re-renders as the menu goes dirty. The open panel or
  // dialog has one save: Save dish, or Save settings in Menu settings.
  return (screen.queryByRole('button', { name: /^Save settings$/ }) ??
    screen.getByRole('button', {
      name: /^(Save dish|Saving…|Photo uploading…)$/,
    })) as HTMLButtonElement;
}

/** Opens a dish from its row in the list. */
async function openDish(name: string) {
  fireEvent.click(await screen.findByRole('button', { name: `Edit ${name}` }));
  await screen.findByRole('button', { name: /^(Save dish|Photo uploading…)$/ });
}

async function openSettings() {
  fireEvent.click(screen.getByRole('button', { name: 'Menu settings' }));
  await screen.findByRole('dialog', { name: 'Menu settings' });
}

/** Renders the page and, unless `open` is null, opens a dish (by default the first named one). */
async function renderPage(
  items: MenuItem[],
  open: string | null = items.find((i) => i.name)?.name ?? null,
) {
  menuGet.mockResolvedValue(savedMenu(items));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MenuAdminPage />
    </QueryClientProvider>,
  );
  await screen.findByRole('button', { name: '+ Dish' });
  if (open) await openDish(open);
}

beforeEach(() => {
  access.canApprove = true;
  access.loaded = true;
  access.error = null;
  access.fetchAccess.mockReset();
  setAvailability.mockReset();
  notifyError.mockReset();
  menuGet.mockReset();
  menuPut.mockReset();
  catalogGet.mockReset();
  catalogGet.mockResolvedValue({ menu: { sections: [] }, directStock: [] });
});

afterEach(() => {
  // `globals: false` in this workspace means RTL registers no auto cleanup of its own.
  cleanup();
  vi.restoreAllMocks();
});

describe('MenuAdminPage list', () => {
  it('shows one row per dish with its prices, and a section line', async () => {
    await renderPage([portionedItem, plainItem], null);
    const mains = within(screen.getByRole('region', { name: 'Mains' }));
    const biryani = within(mains.getByRole('button', { name: 'Edit Chicken Biryani' }));
    expect(biryani.getByText('Half')).toBeTruthy();
    expect(biryani.getByText('₹180')).toBeTruthy();
    expect(biryani.getByText('₹320')).toBeTruthy();
    expect(
      within(mains.getByRole('button', { name: 'Edit Masala Chai' })).getByText('₹30'),
    ).toBeTruthy();
    // No photo: the dish's initials stand in.
    expect(biryani.getByText('CB')).toBeTruthy();
    expect(screen.getByText(/1 section · 2 dishes · prices include GST/)).toBeTruthy();
    // No form is open until a dish is tapped.
    expect(screen.queryByLabelText('Price')).toBeNull();
  });

  it('switches a dish sold out at once, through the availability call', async () => {
    setAvailability.mockResolvedValue({ revision: 4 });
    await renderPage([plainItem], null);
    const sale = screen.getByLabelText('Masala Chai on sale') as HTMLInputElement;
    expect(sale.checked).toBe(true);
    fireEvent.click(sale);
    await waitFor(() =>
      expect(setAvailability).toHaveBeenCalledWith([{ id: 'm2', available: false }]),
    );
    expect(menuPut).not.toHaveBeenCalled();
    await waitFor(() =>
      expect((screen.getByLabelText('Masala Chai on sale') as HTMLInputElement).checked).toBe(
        false,
      ),
    );
    expect(screen.getByText(/1 sold out/)).toBeTruthy();
  });

  it('finds dishes by name', async () => {
    await renderPage([portionedItem, plainItem], null);
    fireEvent.change(screen.getByPlaceholderText('Search dishes or sections…'), {
      target: { value: 'chai' },
    });
    expect(await screen.findByText('1 match for “chai”')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit Chicken Biryani' })).toBeNull();
  });

  it('renames a section from its menu and saves it', async () => {
    menuPut.mockImplementation(async (menu: ShopMenu) => menu);
    await renderPage([plainItem], null);
    fireEvent.click(screen.getByRole('button', { name: 'More for Mains' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Rename section' }));
    fireEvent.change(await screen.findByLabelText(/Section name/), { target: { value: 'Drinks' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(menuPut).toHaveBeenCalledTimes(1));
    expect((menuPut.mock.calls[0][0] as ShopMenu).sections[0].title).toBe('Drinks');
  });

  it('sets one kitchen station for every dish of a section', async () => {
    menuPut.mockImplementation(async (menu: ShopMenu) => menu);
    await renderPage([plainItem, portionedItem], null);
    fireEvent.click(screen.getByRole('button', { name: 'More for Mains' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Kitchen station for all its dishes' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Kitchen station' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Station for the section' }));
    fireEvent.click(screen.getByRole('option', { name: 'No ticket' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(menuPut).toHaveBeenCalledTimes(1));
    const items = (menuPut.mock.calls[0][0] as ShopMenu).sections[0].items;
    expect(items.map((i) => i.department)).toEqual(['NONE', 'NONE']);
  });

  it('asks before deleting a section, then saves without it', async () => {
    menuPut.mockImplementation(async (menu: ShopMenu) => menu);
    await renderPage([plainItem], null);
    fireEvent.click(screen.getByRole('button', { name: 'More for Mains' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete section' }));
    expect(menuPut).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(menuPut).toHaveBeenCalledTimes(1));
    expect((menuPut.mock.calls[0][0] as ShopMenu).sections.some((x) => x.title === 'Mains')).toBe(
      false,
    );
  });
});

describe('MenuAdminPage dish panel', () => {
  it('adds a new dish to a section and saves it with Save dish', async () => {
    menuPut.mockImplementation(async (menu: ShopMenu) => menu);
    await renderPage([plainItem], null);
    fireEvent.click(screen.getByRole('button', { name: 'Add dish to Mains' }));
    expect(await screen.findByRole('heading', { name: 'New dish' })).toBeTruthy();
    expect(saveButton().disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Dish name/), { target: { value: 'Lassi' } });
    fireEvent.change(screen.getByLabelText('Price'), { target: { value: '60' } });
    fireEvent.click(saveButton());
    await waitFor(() => expect(menuPut).toHaveBeenCalledTimes(1));
    const names = (menuPut.mock.calls[0][0] as ShopMenu).sections[0].items.map((i) => i.name);
    expect(names).toEqual(['Masala Chai', 'Lassi']);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save dish' })).toBeNull());
  });

  it('asks before closing over unsaved changes, and Discard puts the dish back', async () => {
    await renderPage([plainItem]);
    fireEvent.change(screen.getByLabelText('Price'), { target: { value: '99' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save dish' })).toBeNull());
    expect(screen.getByText('₹30')).toBeTruthy();
    expect(menuPut).not.toHaveBeenCalled();
  });

  it('closes at once when nothing changed', async () => {
    await renderPage([plainItem]);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save dish' })).toBeNull());
    expect(screen.queryByText('Discard your changes?')).toBeNull();
  });

  it('asks before deleting a dish, then saves the menu without it', async () => {
    menuPut.mockImplementation(async (menu: ShopMenu) => menu);
    await renderPage([plainItem, portionedItem]);
    fireEvent.click(screen.getByRole('button', { name: 'Delete dish' }));
    expect(menuPut).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(menuPut).toHaveBeenCalledTimes(1));
    expect((menuPut.mock.calls[0][0] as ShopMenu).sections[0].items.map((i) => i.id)).toEqual([
      'm1',
    ]);
  });
});

describe('MenuAdminPage portions', () => {
  it('switches between one price and portions, keeping the price that was typed', async () => {
    menuPut.mockImplementation(async (menu: ShopMenu) => menu);
    await renderPage([plainItem]);
    fireEvent.click(screen.getByRole('button', { name: 'By portion' }));
    expect(
      (screen.getByLabelText('Portion 1 price for Masala Chai') as HTMLInputElement).value,
    ).toBe('30');
    fireEvent.change(screen.getByLabelText('Portion 1 name for Masala Chai'), {
      target: { value: 'Cup' },
    });
    fireEvent.click(screen.getByRole('button', { name: '+ Add portion' }));
    expect(screen.getByLabelText('Portion 2 name for Masala Chai')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'One price' }));
    expect((screen.getByLabelText('Price') as HTMLInputElement).value).toBe('30');
    expect(screen.queryByLabelText('Portion 1 name for Masala Chai')).toBeNull();
  });

  it('shows the photo, name, section and On sale at the top, with Cancel and Delete below', async () => {
    await renderPage([plainItem]);
    expect(screen.getByRole('heading', { name: 'Masala Chai' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add a photo of Masala Chai' })).toBeTruthy();
    expect((screen.getByLabelText('On sale') as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByLabelText('On sale'));
    expect(screen.getByLabelText('Sold out')).toBeTruthy();
    expect(saveButton().disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save dish' })).toBeNull());
  });

  it('opens clean, with Save dish disabled', async () => {
    await renderPage([portionedItem]);
    expect(saveButton().disabled).toBe(true);
  });

  it('lists each saved portion as a name and a price the shop can edit', async () => {
    await renderPage([portionedItem]);
    const name = screen.getByLabelText('Portion 1 name for Chicken Biryani') as HTMLInputElement;
    const price = screen.getByLabelText('Portion 1 price for Chicken Biryani') as HTMLInputElement;
    expect(name.value).toBe('Half');
    expect(price.value).toBe('180');
    expect(
      (screen.getByLabelText('Portion 2 name for Chicken Biryani') as HTMLInputElement).value,
    ).toBe('Full');
  });

  it('notices a portion rename — the dirty check must include rates', async () => {
    await renderPage([portionedItem]);
    expect(saveButton().disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Portion 1 name for Chicken Biryani'), {
      target: { value: 'Half plate' },
    });
    expect(saveButton().disabled).toBe(false);
  });

  it('notices a portion reprice', async () => {
    await renderPage([portionedItem]);
    fireEvent.change(screen.getByLabelText('Portion 2 price for Chicken Biryani'), {
      target: { value: '340' },
    });
    expect(saveButton().disabled).toBe(false);
  });

  it('notices a portion being removed', async () => {
    await renderPage([portionedItem]);
    fireEvent.click(screen.getByRole('button', { name: 'Remove portion Full' }));
    expect(saveButton().disabled).toBe(false);
  });

  it('stays clean while a newly added portion row is still blank', async () => {
    await renderPage([plainItem]);
    fireEvent.click(screen.getByRole('button', { name: 'By portion' }));
    // An empty row is not yet a portion; it becomes one, and makes the menu dirty, on naming.
    expect(saveButton().disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Portion 1 name for Masala Chai'), {
      target: { value: 'Qtr' },
    });
    expect(saveButton().disabled).toBe(false);
  });

  it('freezes a new portion id as a slug of its first name and keeps it through a rename', async () => {
    await renderPage([plainItem]);
    menuPut.mockImplementation(async (menu: ShopMenu) => menu);
    fireEvent.click(screen.getByRole('button', { name: 'By portion' }));
    fireEvent.change(screen.getByLabelText('Portion 1 name for Masala Chai'), {
      target: { value: 'Half Cup' },
    });
    fireEvent.change(screen.getByLabelText('Portion 1 price for Masala Chai'), {
      target: { value: '25' },
    });
    // The shop renames it afterwards. The id must not follow, or every cart line and kitchen
    // ticket already pointing at `menu:m2@half-cup` is orphaned.
    fireEvent.change(screen.getByLabelText('Portion 1 name for Masala Chai'), {
      target: { value: 'Small cup' },
    });
    fireEvent.click(saveButton());
    await waitFor(() => expect(menuPut).toHaveBeenCalledTimes(1));
    const sent = menuPut.mock.calls[0][0] as ShopMenu;
    const item = sent.sections[0].items.find((i) => i.id === 'm2');
    expect(item?.rates).toEqual([{ id: 'half-cup', name: 'Small cup', price: 25 }]);
    expect(item?.sellingPrice).toBeNull();
  });

  it('keeps an unportioned item on its single price when saved', async () => {
    await renderPage([plainItem]);
    menuPut.mockImplementation(async (menu: ShopMenu) => menu);
    fireEvent.change(screen.getByLabelText('Price'), { target: { value: '35' } });
    fireEvent.click(saveButton());
    await waitFor(() => expect(menuPut).toHaveBeenCalledTimes(1));
    const item = (menuPut.mock.calls[0][0] as ShopMenu).sections[0].items[0];
    expect(item.sellingPrice).toBe(35);
    expect(item.rates).toEqual([]);
  });

  it('hides the single price on a portioned item', async () => {
    await renderPage([portionedItem]);
    expect(screen.queryByLabelText('Price')).toBeNull();
  });

  it('keeps the same portion name input while its first letters are typed', async () => {
    await renderPage([plainItem]);
    fireEvent.click(screen.getByRole('button', { name: 'By portion' }));
    const input = screen.getByLabelText('Portion 1 name for Masala Chai');
    input.focus();
    fireEvent.change(input, { target: { value: 'H' } });
    fireEvent.change(input, { target: { value: 'Ha' } });
    expect(screen.getByLabelText('Portion 1 name for Masala Chai')).toBe(input);
    expect(document.activeElement).toBe(input);
  });
});

describe('MenuAdminPage GST setting', () => {
  const gstSwitch = () =>
    screen.getByRole('checkbox', { name: /prices include gst/i }) as HTMLInputElement;

  it('reads a menu that never chose as GST included, and starts clean', async () => {
    await renderPage([plainItem], null);
    await openSettings();
    expect(gstSwitch().checked).toBe(true);
    expect(saveButton().disabled).toBe(true);
  });

  it('turning it off makes the menu dirty and saves menuPricesIncludeGst: false', async () => {
    await renderPage([plainItem], null);
    menuPut.mockImplementation(async (menu: ShopMenu) => menu);
    await openSettings();
    fireEvent.click(gstSwitch());
    expect(saveButton().disabled).toBe(false);
    fireEvent.click(saveButton());
    await waitFor(() => expect(menuPut).toHaveBeenCalledTimes(1));
    expect(menuPut.mock.calls[0][0].menuPricesIncludeGst).toBe(false);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText(/prices plus GST/)).toBeTruthy();
  });

  it('Cancel puts the setting back', async () => {
    await renderPage([plainItem], null);
    await openSettings();
    fireEvent.click(gstSwitch());
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await openSettings();
    expect(gstSwitch().checked).toBe(true);
  });

  it('shows what the server stored', async () => {
    menuGet.mockResolvedValue({ ...savedMenu([plainItem]), menuPricesIncludeGst: false });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MenuAdminPage />
      </QueryClientProvider>,
    );
    expect(await screen.findByText(/prices plus GST/)).toBeTruthy();
    await openSettings();
    expect(gstSwitch().checked).toBe(false);
    expect(saveButton().disabled).toBe(true);
  });
});

describe('MenuAdminPage linked stock', () => {
  const lassiLot = { id: 'inv-1', name: 'Lassi', currentBaseCount: 8, sellingPrice: 40 };
  const cokeLot = { id: 'inv-2', name: 'Coke', currentBaseCount: 5, sellingPrice: 20 };

  function linked(inventoryId: string, name: string): MenuItem {
    return {
      id: `link-${inventoryId}`,
      name,
      sellingPrice: null,
      sellMode: 'direct',
      inventoryId,
      available: true,
    };
  }

  async function renderWithLots(items: MenuItem[], lots: object[], open: string | null = null) {
    catalogGet.mockResolvedValue({ menu: { sections: [] }, directStock: lots });
    await renderPage(items, null);
    await waitFor(() => expect(catalogGet).toHaveBeenCalled());
    if (open) await openDish(open);
  }

  const openPicker = () => {
    fireEvent.click(screen.getByRole('button', { name: 'More for Mains' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Add a stock item' }));
  };

  it('offers only unlinked stock in the picker', async () => {
    await renderWithLots([plainItem, linked('inv-1', 'Lassi')], [lassiLot, cokeLot]);
    openPicker();
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('Coke');
    expect(dialog.textContent).not.toContain('Lassi');
  });

  it('picking a stock item saves it at once as a direct link without a price', async () => {
    await renderWithLots([plainItem], [lassiLot, cokeLot]);
    menuPut.mockImplementation(async (menu: ShopMenu) => menu);
    openPicker();
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /Coke/ }));
    await waitFor(() => expect(menuPut).toHaveBeenCalledTimes(1));
    const sent = menuPut.mock.calls[0][0] as ShopMenu;
    const item = sent.sections[0].items.find((i) => i.inventoryId === 'inv-2');
    expect(item).toMatchObject({ sellMode: 'direct', inventoryId: 'inv-2', sellingPrice: null });
    expect(typeof sent.revision).toBe('number');
  });

  it("a linked dish shows the lot's price and stock read-only", async () => {
    await renderWithLots([linked('inv-2', 'Coke')], [cokeLot], 'Coke');
    expect(await screen.findByText('₹20.00')).toBeTruthy();
    expect(screen.getByText('5 in stock')).toBeTruthy();
    expect(screen.queryByLabelText('Price')).toBeNull();
  });

  it('a link whose lot is gone says so and can still be removed', async () => {
    menuPut.mockImplementation(async (menu: ShopMenu) => menu);
    await renderWithLots([plainItem, linked('inv-9', 'Old Juice')], [cokeLot]);
    expect(await screen.findByText('Stock item missing')).toBeTruthy();
    await openDish('Old Juice');
    fireEvent.click(screen.getByRole('button', { name: 'Remove Old Juice' }));
    await waitFor(() => expect(menuPut).toHaveBeenCalledTimes(1));
    expect((menuPut.mock.calls[0][0] as ShopMenu).sections[0].items.map((i) => i.id)).toEqual([
      'm2',
    ]);
  });
});

describe('MenuAdminPage dish details', () => {
  it('editingOnlyTheFoodTypeEnablesSave', async () => {
    await renderPage([plainItem]);
    expect(saveButton().disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Veg' }));
    expect(saveButton().disabled).toBe(false);
  });

  it('settingNotSetOnAnUnmarkedDishIsNotAChange', async () => {
    await renderPage([plainItem]);
    fireEvent.click(screen.getByRole('button', { name: 'Not set' }));
    expect(saveButton().disabled).toBe(true);
  });

  it('editingOnlySpicyEnablesSave', async () => {
    await renderPage([plainItem]);
    fireEvent.click(screen.getByLabelText('Spicy'));
    expect(saveButton().disabled).toBe(false);
  });

  it('editingOnlyTheDescriptionEnablesSave', async () => {
    await renderPage([plainItem]);
    fireEvent.change(screen.getByLabelText('Description for Masala Chai'), {
      target: { value: 'Strong and sweet' },
    });
    expect(saveButton().disabled).toBe(false);
  });

  it('editingOnlyThePhotoEnablesSave', async () => {
    uploadPhoto.mockResolvedValue({ photoKey: 'shops/shop-1/menu/dish-new.jpg' });
    await renderPage([plainItem]);
    fireEvent.change(screen.getByLabelText('Photo for Masala Chai'), {
      target: { files: [new File(['b'], 'b.png', { type: 'image/png' })] },
    });
    await waitFor(() => expect(saveButton().disabled).toBe(false));
  });

  it('theSavedMenuCarriesTheDetails', async () => {
    menuPut.mockResolvedValue(savedMenu([plainItem]));
    await renderPage([plainItem]);
    fireEvent.click(screen.getByRole('button', { name: 'Non-veg' }));
    fireEvent.click(saveButton());
    await waitFor(() => expect(menuPut).toHaveBeenCalled());
    const sent = menuPut.mock.calls[0][0] as ShopMenu;
    expect(sent.sections[0].items[0].foodType).toBe('NON_VEG');
  });

  it('aPlacedStockItemCanBeMarked', async () => {
    const stock: MenuItem = {
      id: 'st1',
      name: 'Coke',
      sellingPrice: null,
      sellMode: 'direct',
      inventoryId: 'lot-1',
      available: true,
    };
    await renderPage([stock]);
    fireEvent.click(screen.getByRole('button', { name: 'Veg' }));
    expect(saveButton().disabled).toBe(false);
    expect(screen.queryByLabelText('Description for Coke')).toBeNull();
    expect(screen.queryByLabelText('Spicy')).toBeNull();
  });

  it('saveWaitsForAPhotoThatIsStillUploading', async () => {
    let finish!: (v: { photoKey: string }) => void;
    uploadPhoto.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await renderPage([plainItem]);
    fireEvent.click(screen.getByRole('button', { name: 'Veg' }));
    expect(saveButton().disabled).toBe(false);
    fireEvent.change(screen.getByLabelText('Photo for Masala Chai'), {
      target: { files: [new File(['b'], 'b.png', { type: 'image/png' })] },
    });
    await waitFor(() => expect(saveButton().disabled).toBe(true));
    expect(saveButton().textContent).toBe('Photo uploading…');
    finish({ photoKey: 'shops/shop-1/menu/dish-new.jpg' });
    await waitFor(() => expect(saveButton().disabled).toBe(false));
  });

  it('aPickedPhotoIsSavedWithTheMenu', async () => {
    uploadPhoto.mockResolvedValue({ photoKey: 'shops/shop-1/menu/dish-new.jpg' });
    menuPut.mockResolvedValue(savedMenu([plainItem]));
    await renderPage([plainItem]);
    fireEvent.change(screen.getByLabelText('Photo for Masala Chai'), {
      target: { files: [new File(['b'], 'b.png', { type: 'image/png' })] },
    });
    await waitFor(() => expect(saveButton().disabled).toBe(false));
    fireEvent.click(saveButton());
    await waitFor(() => expect(menuPut).toHaveBeenCalled());
    const sent = menuPut.mock.calls[0][0] as ShopMenu;
    expect(sent.sections[0].items[0].photoKey).toBe('shops/shop-1/menu/dish-new.jpg');
  });
});

describe('MenuAdminPage for a cashier', () => {
  async function renderAsCashier(items: MenuItem[]) {
    access.canApprove = false;
    menuGet.mockResolvedValue(savedMenu(items));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MenuAdminPage />
      </QueryClientProvider>,
    );
    await screen.findByText(/Only the owner or a manager can change the menu/);
  }

  it('offers no way to edit or save the menu', async () => {
    await renderAsCashier([plainItem]);

    expect(screen.queryByRole('button', { name: '+ Dish' })).toBeNull();
    expect(screen.queryByRole('button', { name: '+ Section' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Menu settings' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Edit / })).toBeNull();
    expect(screen.queryByRole('button', { name: /^More for / })).toBeNull();
    expect(screen.getByText('Masala Chai')).toBeTruthy();
  });

  it('shows the whole menu as the owner sees it: sections, prices and search', async () => {
    await renderAsCashier([plainItem]);

    expect(screen.getByRole('region', { name: 'Mains' })).toBeTruthy();
    expect(screen.getByPlaceholderText('Search dishes or sections…')).toBeTruthy();
    expect(screen.getByText(/1 dish/)).toBeTruthy();
  });

  it('marks a dish sold out through the availability call, not a menu save', async () => {
    setAvailability.mockResolvedValue({ revision: 4 });
    await renderAsCashier([plainItem]);

    fireEvent.click(screen.getByLabelText('Masala Chai on sale'));

    await waitFor(() =>
      expect(setAvailability).toHaveBeenCalledWith([{ id: 'm2', available: false }]),
    );
    expect(menuPut).not.toHaveBeenCalled();
    await waitFor(() =>
      expect((screen.getByLabelText('Masala Chai on sale') as HTMLInputElement).checked).toBe(
        false,
      ),
    );
  });

  it('keeps the dish as it was and says so when the change fails', async () => {
    setAvailability.mockRejectedValue(new Error('Not on the menu any more'));
    await renderAsCashier([plainItem]);

    fireEvent.click(screen.getByLabelText('Masala Chai on sale'));

    await waitFor(() => expect(notifyError).toHaveBeenCalledWith('Not on the menu any more'));
    expect((screen.getByLabelText('Masala Chai on sale') as HTMLInputElement).checked).toBe(true);
  });

  it('two dishes with one name each have their own switch', async () => {
    setAvailability.mockResolvedValue({ revision: 4 });
    menuGet.mockResolvedValue({
      revision: 3,
      sections: [
        {
          id: 's1',
          title: 'Mains',
          sortOrder: 0,
          items: [{ ...plainItem, id: 'naan-1', name: 'Naan' }],
        },
        {
          id: 's2',
          title: 'Breads',
          sortOrder: 1,
          items: [{ ...plainItem, id: 'naan-2', name: 'Naan' }],
        },
      ],
    });
    access.canApprove = false;
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MenuAdminPage />
      </QueryClientProvider>,
    );
    await screen.findByText(/Only the owner or a manager can change the menu/);

    // Each dish has its own switch, even with the same name.
    fireEvent.click(screen.getAllByLabelText('Naan on sale')[1]);

    await waitFor(() =>
      expect(setAvailability).toHaveBeenCalledWith([{ id: 'naan-2', available: false }]),
    );
    expect((screen.getAllByLabelText('Naan on sale')[0] as HTMLInputElement).checked).toBe(true);
  });

  it('waits for the permissions instead of showing the cashier screen', async () => {
    access.loaded = false;
    menuGet.mockResolvedValue(savedMenu([plainItem]));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MenuAdminPage />
      </QueryClientProvider>,
    );

    await waitFor(() => expect(access.fetchAccess).toHaveBeenCalled());
    expect(screen.queryByText(/Only the owner or a manager can change the menu/)).toBeNull();
    expect(screen.queryByRole('button', { name: '+ Dish' })).toBeNull();
  });

  it('says so and offers a retry when the permissions cannot be read', async () => {
    access.loaded = false;
    access.error = 'Network down';
    menuGet.mockResolvedValue(savedMenu([plainItem]));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MenuAdminPage />
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(access.fetchAccess).toHaveBeenLastCalledWith({ force: true });
    expect(screen.queryByText(/Only the owner or a manager can change the menu/)).toBeNull();
  });

  it('a manager still gets the full editor', async () => {
    await renderPage([plainItem], null);

    expect(screen.getByRole('button', { name: '+ Dish' })).toBeTruthy();
    expect(screen.queryByText(/Only the owner or a manager can change the menu/)).toBeNull();
  });
});

describe('MenuAdminPage shared extras', () => {
  const crust = {
    id: 'crust',
    name: 'Choose your crust',
    required: true,
    min: 1,
    max: 1,
    options: [
      { id: 'thin', name: 'Thin crust', price: 0 },
      { id: 'thick', name: 'Thick crust', price: 0, available: false },
    ],
  };
  const pizza: MenuItem = {
    id: 'p1',
    name: 'Margherita',
    sellingPrice: 250,
    sellMode: 'menu',
    available: true,
    extraGroupIds: ['crust'],
  };

  async function renderWithExtras(items: MenuItem[]) {
    menuGet.mockResolvedValue({ ...savedMenu(items), extraGroups: [crust] });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MenuAdminPage />
      </QueryClientProvider>,
    );
    await screen.findByRole('button', { name: '+ Dish' });
  }
  const gst = () =>
    screen.getByRole('checkbox', { name: /prices include gst/i }) as HTMLInputElement;

  it('saveWithoutTouchingExtrasSendsThemUnchanged', async () => {
    await renderWithExtras([pizza, plainItem]);
    menuPut.mockImplementation(async (menu: ShopMenu) => menu);
    await openDish('Masala Chai');
    expect(saveButton().disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Price'), { target: { value: '35' } });
    fireEvent.click(saveButton());
    await waitFor(() => expect(menuPut).toHaveBeenCalledTimes(1));
    const sent = menuPut.mock.calls[0][0] as ShopMenu;
    // A stale or careless save never wipes the groups or a dish's attachment.
    expect(sent.extraGroups).toEqual([crust]);
    expect(sent.sections[0].items[0].extraGroupIds).toEqual(['crust']);
  });

  it('attachingAGroupToADish', async () => {
    await renderWithExtras([plainItem]);
    menuPut.mockImplementation(async (menu: ShopMenu) => menu);
    await openDish('Masala Chai');
    const tick = screen.getByRole('checkbox', {
      name: 'Choose your crust on Masala Chai',
    }) as HTMLInputElement;
    expect(tick.checked).toBe(false);
    fireEvent.click(tick);
    expect(saveButton().disabled).toBe(false);
    fireEvent.click(saveButton());
    await waitFor(() => expect(menuPut).toHaveBeenCalledTimes(1));
    expect((menuPut.mock.calls[0][0] as ShopMenu).sections[0].items[0].extraGroupIds).toEqual([
      'crust',
    ]);
  });

  it('notices an edit to a group: the dirty check includes extraGroups', async () => {
    await renderWithExtras([pizza]);
    await openSettings();
    expect(saveButton().disabled).toBe(true);
    fireEvent.click(screen.getByLabelText('Thick crust available'));
    expect(saveButton().disabled).toBe(false);
  });

  it('changingOnlyAnOptionVegMarkIsDirtyAndSaved', async () => {
    await renderWithExtras([pizza]);
    menuPut.mockImplementation(async (menu: ShopMenu) => menu);
    await openSettings();
    expect(saveButton().disabled).toBe(true);
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Food type for Thin crust' })).getByRole('button', {
        name: 'Veg',
      }),
    );
    expect(saveButton().disabled).toBe(false);
    fireEvent.click(saveButton());
    await waitFor(() => expect(menuPut).toHaveBeenCalledTimes(1));
    const options = (menuPut.mock.calls[0][0] as ShopMenu).extraGroups?.[0].options;
    expect(options?.[0]).toMatchObject({ id: 'thin', foodType: 'VEG' });
    expect(options?.[1]).not.toHaveProperty('foodType');
  });

  it('deleteGroupInUseShowsTheRefusal', async () => {
    await renderWithExtras([pizza]);
    menuPut.mockRejectedValue(new Error('Remove the extra group "crust" from Margherita first'));
    await openSettings();
    fireEvent.click(screen.getByRole('button', { name: 'Delete group' }));
    fireEvent.click(saveButton());
    expect(
      await screen.findByText('Remove the extra group "crust" from Margherita first'),
    ).toBeTruthy();
    expect((menuPut.mock.calls[0][0] as ShopMenu).extraGroups).toEqual([]);
    expect(screen.getByRole('dialog', { name: 'Menu settings' })).toBeTruthy();
  });

  it('shows the GST choice and the groups the server stored after a save', async () => {
    await renderWithExtras([pizza]);
    // A new group comes back with the id the server derived, and can then be ticked on a dish.
    const toppings = {
      id: 'toppings',
      name: 'Toppings',
      required: false,
      min: 0,
      max: 1,
      options: [{ id: 'cheese', name: 'Cheese', price: 20 }],
    };
    menuPut.mockImplementation(async (menu: ShopMenu) => ({
      ...menu,
      revision: 4,
      extraGroups: [crust, toppings],
    }));
    await openSettings();
    fireEvent.click(gst());
    fireEvent.click(saveButton());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await openDish('Margherita');
    expect(screen.getByRole('checkbox', { name: 'Toppings on Margherita' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await openSettings();
    expect(gst().checked).toBe(false);
    expect(saveButton().disabled).toBe(true);
    // The next save names the new revision, or it would be refused as a conflict.
    fireEvent.click(gst());
    fireEvent.click(saveButton());
    await waitFor(() => expect(menuPut).toHaveBeenCalledTimes(2));
    expect(menuPut.mock.calls[1][0]).toMatchObject({
      revision: 4,
      menuPricesIncludeGst: true,
      extraGroups: [crust, toppings],
    });
  });

  it('a revision conflict is shown and keeps the unsaved edits', async () => {
    await renderWithExtras([pizza]);
    const conflict = 'Menu revision conflict — reload the menu and try again (expected revision 9)';
    menuPut.mockRejectedValue(new Error(conflict));
    await openSettings();
    fireEvent.click(gst());
    fireEvent.click(saveButton());
    expect(await screen.findByText(conflict)).toBeTruthy();
    expect(gst().checked).toBe(false);
    expect(saveButton().disabled).toBe(false);
  });

  it('a cashier sees no shared extras, only the dishes', async () => {
    access.canApprove = false;
    menuGet.mockResolvedValue({ ...savedMenu([pizza]), extraGroups: [crust] });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MenuAdminPage />
      </QueryClientProvider>,
    );
    await screen.findByText(/Only the owner or a manager can change the menu/);
    expect(screen.queryByRole('region', { name: 'Shared extras' })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: /Choose your crust/ })).toBeNull();
  });
});
