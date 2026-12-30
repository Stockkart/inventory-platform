/** @vitest-environment jsdom */
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Box, productChrome } from '@inventory-platform/ui-kit';
import type {
  ExtraGroup,
  InventoryItem,
  MenuItem,
  MenuRate,
  SellCatalog,
} from '@inventory-platform/product/types';
import {
  lineSellableRef,
  menuSellableRef,
  menuSellableRefWithChoices,
} from '@inventory-platform/product/types';
import { CafeSellCatalogPanel, sectionTone } from './CafeSellCatalogPanel';

/**
 * These tests drive the rendered catalog. The behaviour at stake — that a portioned item cannot
 * reach the cart without a portion, that each portion shows its own price, and that Half and
 * Full become two lines — lives in the panel's own event handlers and in the cart keying, not in
 * any function that could be pulled out and tested on its own.
 *
 * Nothing is mocked with `vi.mock`. `onAddMenuItem` is a plain `vi.fn()`, and the two-lines test
 * runs the real `menuSellableRef` / `lineSellableRef` against a real reducer, so an assertion
 * here can only pass if the component actually did the thing.
 */

function menuItem(overrides: Partial<MenuItem> = {}): MenuItem {
  return {
    id: 'm1',
    name: 'Chicken Biryani',
    sellingPrice: null,
    sellMode: 'menu',
    available: true,
    rates: [
      { id: 'half', name: 'Half', price: 180 },
      { id: 'full', name: 'Full', price: 320 },
    ],
    ...overrides,
  };
}

const plainItem = menuItem({
  id: 'm2',
  name: 'Masala Chai',
  sellingPrice: 30,
  rates: undefined,
});

function catalogOf(...items: MenuItem[]): SellCatalog {
  return {
    menu: { sections: [{ id: 's1', title: 'Mains', items }] },
    directStock: [] as InventoryItem[],
  };
}

function renderPanel(catalog: SellCatalog) {
  const onAddMenuItem = vi.fn();
  const onAddDirectStock = vi.fn();
  render(
    <CafeSellCatalogPanel
      catalog={catalog}
      onAddMenuItem={onAddMenuItem}
      onAddDirectStock={onAddDirectStock}
    />,
  );
  return { onAddMenuItem, onAddDirectStock };
}

/** The tile for an item, found fresh each time — tiles re-render as the picker opens and closes. */
function tile(name: string): HTMLElement {
  return screen.getByRole('button', { name: new RegExp(name, 'i') });
}

function picker(): HTMLElement {
  return screen.getByRole('dialog');
}

afterEach(() => {
  // This workspace runs vitest with `globals: false`, so RTL never registers its own auto
  // cleanup and every rendered panel would otherwise pile up in the same document.
  cleanup();
});

describe('CafeSellCatalogPanel portions', () => {
  it('shows a price range on a portioned tile instead of one misleading price', () => {
    renderPanel(catalogOf(menuItem()));
    expect(tile('Chicken Biryani').textContent).toContain('₹180 – ₹320');
    expect(tile('Chicken Biryani').textContent).toContain('2 portions');
  });

  it('opens a picker listing every portion with its own price beside its own name', () => {
    renderPanel(catalogOf(menuItem()));
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(tile('Chicken Biryani'));

    const dialog = picker();
    expect(dialog.textContent).toContain('Chicken Biryani');
    // Each row carries its own price: a bare name beside the range would leave the cashier
    // guessing which half of "₹180 – ₹320" they just charged.
    const half = within(dialog).getByRole('button', { name: /Half/i });
    expect(half.textContent).toContain('Half');
    expect(half.textContent).toContain('₹180.00');
    const full = within(dialog).getByRole('button', { name: /Full/i });
    expect(full.textContent).toContain('Full');
    expect(full.textContent).toContain('₹320.00');
  });

  it('adds nothing while the picker is merely open — the picker is the only way in', () => {
    const { onAddMenuItem } = renderPanel(catalogOf(menuItem()));
    fireEvent.click(tile('Chicken Biryani'));
    expect(picker()).toBeTruthy();
    expect(onAddMenuItem).not.toHaveBeenCalled();
  });

  it('adds the chosen portion and closes the picker', () => {
    const { onAddMenuItem } = renderPanel(catalogOf(menuItem()));
    fireEvent.click(tile('Chicken Biryani'));
    fireEvent.click(within(picker()).getByRole('button', { name: /Half/i }));

    expect(onAddMenuItem).toHaveBeenCalledTimes(1);
    const [item, rate] = onAddMenuItem.mock.calls[0] as [MenuItem, MenuRate];
    expect(item.id).toBe('m1');
    expect(rate).toEqual({ id: 'half', name: 'Half', price: 180 });
    expect(menuSellableRef(item.id, rate.id)).toBe('menu:m1@half');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('dismisses on Escape without adding anything', () => {
    const { onAddMenuItem } = renderPanel(catalogOf(menuItem()));
    fireEvent.click(tile('Chicken Biryani'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onAddMenuItem).not.toHaveBeenCalled();
  });

  it('dismisses on Cancel without adding anything', () => {
    const { onAddMenuItem } = renderPanel(catalogOf(menuItem()));
    fireEvent.click(tile('Chicken Biryani'));
    fireEvent.click(within(picker()).getByRole('button', { name: /^Cancel$/i }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onAddMenuItem).not.toHaveBeenCalled();
  });

  it('adds an unportioned item straight away, with no picker in the way', () => {
    const { onAddMenuItem } = renderPanel(catalogOf(plainItem));
    expect(tile('Masala Chai').textContent).toContain('₹30');
    expect(tile('Masala Chai').textContent).not.toContain('.00');

    fireEvent.click(tile('Masala Chai'));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onAddMenuItem).toHaveBeenCalledTimes(1);
    expect(onAddMenuItem.mock.calls[0][0].id).toBe('m2');
    expect(onAddMenuItem.mock.calls[0][1]).toBeUndefined();
    expect(menuSellableRef('m2', undefined)).toBe('menu:m2');
  });

  it('ignores a half-typed portion row that has no frozen id yet', () => {
    const { onAddMenuItem } = renderPanel(
      catalogOf(menuItem({ rates: [{ id: '', name: 'Half', price: 180 }], sellingPrice: 50 })),
    );
    // No sellable portion means the item is not portioned, so it adds directly rather than
    // opening a picker whose only row would put `menu:m1@` on the wire.
    fireEvent.click(tile('Chicken Biryani'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onAddMenuItem).toHaveBeenCalledTimes(1);
  });
});

/**
 * A cart that keys lines by sellable ref, exactly as the Sell screen's does, driven by the real
 * panel. Half and Full of one dish must become two lines; two Halves must merge into one.
 */
function CartHarness({ catalog }: { catalog: SellCatalog }) {
  const [lines, setLines] = useState<Array<{ sellableRef: string; name: string; qty: number }>>([]);
  return (
    <>
      <CafeSellCatalogPanel
        catalog={catalog}
        onAddMenuItem={(item, rate) => {
          const ref = menuSellableRef(item.id, rate?.id);
          setLines((prev) => {
            const at = prev.findIndex((line) => lineSellableRef(line) === ref);
            if (at >= 0) {
              const next = [...prev];
              next[at] = { ...next[at], qty: next[at].qty + 1 };
              return next;
            }
            return [
              ...prev,
              { sellableRef: ref, name: rate ? `${item.name} (${rate.name})` : item.name, qty: 1 },
            ];
          });
        }}
        onAddDirectStock={() => undefined}
      />
      <Box as="ul" aria-label="cart">
        {lines.map((line) => (
          <Box as="li" key={line.sellableRef} data-ref={line.sellableRef}>
            {line.name} × {line.qty}
          </Box>
        ))}
      </Box>
    </>
  );
}

function cartRows(): HTMLElement[] {
  return within(screen.getByRole('list', { name: 'cart' })).queryAllByRole('listitem');
}

function choosePortion(itemName: string, portion: RegExp) {
  // Re-query both the tile and the row every time: choosing a portion closes the picker and
  // re-renders the tile, so any element handle kept from a previous click is detached and
  // clicking it would exercise nothing.
  fireEvent.click(tile(itemName));
  fireEvent.click(within(picker()).getByRole('button', { name: portion }));
}

describe('portioned lines in a ref-keyed cart', () => {
  it('makes Half and Full of one dish two separate lines', () => {
    render(<CartHarness catalog={catalogOf(menuItem())} />);

    choosePortion('Chicken Biryani', /Half/i);
    choosePortion('Chicken Biryani', /Full/i);

    const rows = cartRows();
    expect(rows).toHaveLength(2);
    expect(rows.map((row) => row.getAttribute('data-ref'))).toEqual([
      'menu:m1@half',
      'menu:m1@full',
    ]);
    expect(rows[0].textContent).toContain('Chicken Biryani (Half) × 1');
    expect(rows[1].textContent).toContain('Chicken Biryani (Full) × 1');
  });

  it('merges a second Half into the same line, so the split is by portion and not by tap', () => {
    render(<CartHarness catalog={catalogOf(menuItem())} />);

    choosePortion('Chicken Biryani', /Half/i);
    choosePortion('Chicken Biryani', /Half/i);

    const rows = cartRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain('Chicken Biryani (Half) × 2');
  });
});

describe('CafeSellCatalogPanel section tones', () => {
  function twoSectionCatalog(): SellCatalog {
    return {
      menu: {
        sections: [
          { id: 'mains', title: 'Main Course', items: [menuItem()] },
          { id: 'starters', title: 'Starter', items: [plainItem] },
        ],
      },
      directStock: [] as InventoryItem[],
    };
  }

  /** The section wrapper holding a heading. The tab bar repeats the title, so skip matches outside a section. */
  function sectionOf(title: string): HTMLElement {
    const section = screen
      .getAllByText(title)
      .map((el) => el.closest(`.${productChrome.cafeCatalogSection}`))
      .find((el): el is HTMLElement => el instanceof HTMLElement);
    if (!section) throw new Error(`no section for ${title}`);
    return section;
  }

  it('gives each section its own tone, and the stock section its own', () => {
    expect(new Set([sectionTone(0), sectionTone(1), productChrome.cafeToneStock]).size).toBe(3);
    renderPanel(twoSectionCatalog());
    expect(sectionOf('Main Course').classList).toContain(sectionTone(0));
    expect(sectionOf('Starter').classList).toContain(sectionTone(1));
  });

  it('keeps a section in its tone when a search hides the sections before it', () => {
    render(
      <CafeSellCatalogPanel
        catalog={twoSectionCatalog()}
        filterQuery="chai"
        onAddMenuItem={vi.fn()}
        onAddDirectStock={vi.fn()}
      />,
    );
    // Main Course is filtered out, so Starter renders first — and must still wear tone 1.
    expect(screen.queryAllByText('Main Course')).toHaveLength(0);
    expect(sectionOf('Starter').classList).toContain(sectionTone(1));
  });
});

describe('CafeSellCatalogPanel linked stock', () => {
  function lot(overrides: Partial<InventoryItem> = {}): InventoryItem {
    return {
      id: 'inv-1',
      name: 'Lassi',
      currentBaseCount: 8,
      sellingPrice: 40,
      ...overrides,
    } as InventoryItem;
  }
  function link(overrides: Partial<MenuItem> = {}): MenuItem {
    return menuItem({
      id: 'l1',
      name: 'Lassi',
      sellMode: 'direct',
      inventoryId: 'inv-1',
      rates: undefined,
      sellingPrice: null,
      ...overrides,
    });
  }
  function catalog(items: MenuItem[], directStock: InventoryItem[]): SellCatalog {
    return { menu: { sections: [{ id: 'bev', title: 'Beverages', items }] }, directStock };
  }
  /** Section wrapper by heading; the tab bar repeats titles, so skip matches outside a section. */
  function sectionNamed(title: string): HTMLElement {
    const section = screen
      .getAllByText(title)
      .map((el) => el.closest(`.${productChrome.cafeCatalogSection}`))
      .find((el): el is HTMLElement => el instanceof HTMLElement);
    if (!section) throw new Error(`no section for ${title}`);
    return section;
  }

  it('shows a linked lot inside its section with the lot price, and not in Direct stock', () => {
    renderPanel(catalog([link()], [lot(), lot({ id: 'inv-2', name: 'Sprite' })]));
    expect(sectionNamed('Beverages').textContent).toContain('Lassi');
    expect(tile('Lassi').textContent).toContain('₹40');
    expect(tile('Lassi').textContent).toContain('8 in stock');
    expect(sectionNamed('Direct stock').textContent).toContain('Sprite');
    expect(sectionNamed('Direct stock').textContent).not.toContain('Lassi');
  });

  it('adds the lot itself when a linked tile is tapped', () => {
    const { onAddDirectStock, onAddMenuItem } = renderPanel(catalog([link()], [lot()]));
    fireEvent.click(tile('Lassi'));
    expect(onAddDirectStock).toHaveBeenCalledWith(expect.objectContaining({ id: 'inv-1' }));
    expect(onAddMenuItem).not.toHaveBeenCalled();
  });

  it('disables a link whose lot is gone, saying so', () => {
    renderPanel(catalog([link()], []));
    expect(tile('Lassi')).toHaveProperty('disabled', true);
    expect(tile('Lassi').textContent).toContain('Stock item missing');
  });

  it('disables a link whose lot is empty, saying so', () => {
    renderPanel(catalog([link()], [lot({ currentBaseCount: 0 })]));
    expect(tile('Lassi')).toHaveProperty('disabled', true);
    expect(tile('Lassi').textContent).toContain('Out of stock');
  });

  it('filters linked tiles by name and keeps a section that holds only stock', () => {
    render(
      <CafeSellCatalogPanel
        catalog={catalog([link()], [lot()])}
        filterQuery="lass"
        onAddMenuItem={vi.fn()}
        onAddDirectStock={vi.fn()}
      />,
    );
    expect(sectionNamed('Beverages').textContent).toContain('Lassi');
  });
});

describe('food type marks', () => {
  it('aMarkedDishShowsItsMark', () => {
    renderPanel(catalogOf({ ...plainItem, foodType: 'VEG' }));

    const mark = within(tile('Masala Chai')).getByRole('img', { name: 'Veg' });

    expect(mark).toBeTruthy();
  });

  it('anUnmarkedDishShowsNone', () => {
    renderPanel(catalogOf(plainItem));

    expect(within(tile('Masala Chai')).queryByRole('img')).toBeNull();
  });

  it('aPlacedStockItemShowsItsMarkToo', () => {
    const lot = {
      id: 'lot-1',
      name: 'Coke',
      sellingPrice: 40,
      currentBaseCount: 5,
    } as InventoryItem;
    renderPanel({
      menu: {
        sections: [
          {
            id: 's1',
            title: 'Drinks',
            items: [
              {
                id: 'st1',
                name: 'Coke',
                sellingPrice: null,
                sellMode: 'direct',
                inventoryId: 'lot-1',
                available: true,
                foodType: 'NON_VEG',
              },
            ],
          },
        ],
      },
      directStock: [lot],
    });

    expect(within(tile('Coke')).getByRole('img', { name: 'Non-veg' })).toBeTruthy();
  });
});

describe('CafeSellCatalogPanel extras', () => {
  const crust: ExtraGroup = {
    id: 'crust',
    name: 'Choose your crust',
    required: true,
    min: 1,
    max: 1,
    options: [
      { id: 'thin', name: 'Thin crust', price: 0 },
      { id: 'thick', name: 'Thick crust', price: 0 },
    ],
  };
  const toppings: ExtraGroup = {
    id: 'top',
    name: 'Add toppings',
    required: false,
    min: 0,
    max: 3,
    options: [
      { id: 'paneer', name: 'Paneer', price: 40 },
      { id: 'olives', name: 'Olives', price: 30 },
    ],
  };
  const pizza = menuItem({
    id: 'p1',
    name: 'Margherita',
    sellingPrice: 250,
    rates: undefined,
    extraGroupIds: ['top', 'crust'],
  });

  function extrasCatalog(groups: ExtraGroup[], ...items: MenuItem[]): SellCatalog {
    return {
      menu: { sections: [{ id: 's1', title: 'Pizza', items }], extraGroups: groups },
      directStock: [],
    };
  }

  /** The Sell screen's cart, keyed by the ref the page builds from the dialog's picks. */
  function ExtrasCartHarness({ catalog }: { catalog: SellCatalog }) {
    const [refs, setRefs] = useState<string[]>([]);
    return (
      <>
        <CafeSellCatalogPanel
          catalog={catalog}
          onAddMenuItem={(item, rate, picks) => {
            const ref = menuSellableRefWithChoices(item.id, rate?.id ?? null, picks ?? []);
            setRefs((prev) => (prev.includes(ref) ? prev : [...prev, ref]));
          }}
          onAddDirectStock={() => undefined}
        />
        <Box as="ul" aria-label="cart">
          {refs.map((ref) => (
            <Box as="li" key={ref} data-ref={ref}>
              {ref}
            </Box>
          ))}
        </Box>
      </>
    );
  }

  function chooseExtras(...labels: RegExp[]) {
    fireEvent.click(tile('Margherita'));
    const dialog = picker();
    for (const label of labels) {
      fireEvent.click(within(dialog).getByLabelText(label));
    }
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add to order' }));
  }

  it('dishWithGroupsOpensTheDialog', () => {
    const { onAddMenuItem } = renderPanel(extrasCatalog([crust, toppings], pizza));
    fireEvent.click(tile('Margherita'));
    const dialog = picker();
    // Groups follow the dish's own order.
    const headings = within(dialog)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent);
    expect(headings).toEqual(['Add toppings', 'Choose your crust']);
    expect(onAddMenuItem).not.toHaveBeenCalled();
  });

  it('addSendsTheCanonicalRef', () => {
    render(<ExtrasCartHarness catalog={extrasCatalog([crust, toppings], pizza)} />);
    chooseExtras(/Paneer/, /Thin crust/);
    expect(cartRows().map((row) => row.getAttribute('data-ref'))).toEqual([
      'menu:p1@~crust=thin~top=paneer',
    ]);
  });

  it('asks for the portion first, then the extras, and sends both', () => {
    const portioned = {
      ...pizza,
      sellingPrice: null,
      rates: [{ id: 'half', name: 'Half', price: 150 }],
    };
    const { onAddMenuItem } = renderPanel(extrasCatalog([crust, toppings], portioned));
    fireEvent.click(tile('Margherita'));
    fireEvent.click(within(picker()).getByRole('button', { name: /Half/ }));
    fireEvent.click(within(picker()).getByLabelText(/Thick crust/));
    fireEvent.click(within(picker()).getByRole('button', { name: 'Add to order' }));
    expect(onAddMenuItem).toHaveBeenCalledWith(portioned, portioned.rates[0], [
      { groupId: 'crust', optionId: 'thick' },
    ]);
  });

  it('differentChoiceIsANewLine', () => {
    render(<ExtrasCartHarness catalog={extrasCatalog([crust, toppings], pizza)} />);
    chooseExtras(/Thin crust/);
    chooseExtras(/Thick crust/);
    chooseExtras(/Thin crust/);
    expect(cartRows().map((row) => row.getAttribute('data-ref'))).toEqual([
      'menu:p1@~crust=thin',
      'menu:p1@~crust=thick',
    ]);
  });

  it('soldOutDishCannotBeAdded', () => {
    const allGone: ExtraGroup = {
      ...crust,
      options: crust.options.map((option) => ({ ...option, available: false })),
    };
    renderPanel(extrasCatalog([allGone, toppings], pizza, plainItem));
    expect(screen.queryByRole('button', { name: /Margherita/ })).toBeNull();
    expect(tile('Masala Chai')).toBeTruthy();
  });

  it('a dish whose groups are all optional still opens the dialog and adds with no pick', () => {
    const { onAddMenuItem } = renderPanel(
      extrasCatalog([toppings], { ...pizza, extraGroupIds: ['top'] }),
    );
    fireEvent.click(tile('Margherita'));
    fireEvent.click(within(picker()).getByRole('button', { name: 'Add to order' }));
    expect(onAddMenuItem).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'p1' }),
      undefined,
      [],
    );
  });
});

describe('the food type filter', () => {
  const dish = (id: string, name: string, foodType?: MenuItem['foodType']) =>
    menuItem({ id, name, foodType, rates: undefined, sellingPrice: 100 });
  const menu = catalogOf(
    dish('p', 'Kadai Paneer', 'VEG'),
    dish('c', 'Chicken Curry', 'NON_VEG'),
    dish('e', 'Egg Curry', 'EGG'),
    dish('w', 'Water'),
  );
  const chip = (name: string) => screen.getByRole('button', { name });
  const shown = (name: string) => screen.queryByRole('button', { name: new RegExp(name) }) !== null;

  it('shows only the picked types, several at once, and everything when none is picked', () => {
    renderPanel(menu);
    fireEvent.click(chip('Veg'));
    expect([shown('Kadai Paneer'), shown('Chicken Curry'), shown('Water')]).toEqual([
      true,
      false,
      false,
    ]);
    fireEvent.click(chip('Egg'));
    expect([shown('Kadai Paneer'), shown('Egg Curry'), shown('Chicken Curry')]).toEqual([
      true,
      true,
      false,
    ]);
    fireEvent.click(chip('Veg'));
    fireEvent.click(chip('Egg'));
    expect(shown('Water')).toBe(true);
  });

  it('offers only the types on the menu, and nothing on a menu without marks', () => {
    renderPanel(catalogOf(dish('p', 'Kadai Paneer', 'VEG'), dish('w', 'Water')));
    expect(screen.queryByRole('button', { name: 'Non-veg' })).toBeNull();
    cleanup();
    renderPanel(catalogOf(dish('w', 'Water')));
    expect(screen.queryByRole('group', { name: 'Filter by food type' })).toBeNull();
  });

  it('keeps the filter on screen when a search leaves nothing', () => {
    render(
      <CafeSellCatalogPanel
        catalog={menu}
        filterQuery="chicken"
        onAddMenuItem={vi.fn()}
        onAddDirectStock={vi.fn()}
      />,
    );
    fireEvent.click(chip('Veg'));
    expect(screen.getByText('No items match your search')).toBeTruthy();
    fireEvent.click(chip('Veg'));
    expect(shown('Chicken Curry')).toBe(true);
  });
});
