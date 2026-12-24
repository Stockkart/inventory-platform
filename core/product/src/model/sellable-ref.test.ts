import { describe, expect, it } from 'vitest';
import {
  choicesOfRef,
  lineSellableRef,
  menuItemIdFromSellableRef,
  menuRateIdFromSellableRef,
  menuSellableRefWithChoices,
} from './sellable-ref';

// Fixtures copied from the API's MenuChoicesTest (inventory-api, pluginengine) so the two sides
// build one ref for one choice.
describe('menuSellableRefWithChoices', () => {
  it('buildsTheSameRefTheApiDoes', () => {
    expect(
      menuSellableRefWithChoices('x', 'half', [
        { groupId: 'top', optionId: 'paneer' },
        { groupId: 'crust', optionId: 'thin' },
      ]),
    ).toBe('menu:x@half~crust=thin~top=paneer');
    expect(menuSellableRefWithChoices('x', null, [{ groupId: 'crust', optionId: 'thin' }])).toBe(
      'menu:x@~crust=thin',
    );
    expect(menuSellableRefWithChoices('x', null, [])).toBe('menu:x');
    expect(menuSellableRefWithChoices('x', 'half', [])).toBe('menu:x@half');
    expect(
      menuSellableRefWithChoices('x', 'half', [
        { groupId: 'top', optionId: 'paneer' },
        { groupId: 'top', optionId: 'olives' },
        { groupId: 'crust', optionId: 'thin' },
      ]),
    ).toBe('menu:x@half~crust=thin~top=olives~top=paneer');
  });

  it('sortsPicksByCodeUnitNotLocale', () => {
    // Same fixture as hindiIdsSortByCodeUnit: Devanagari sorts after Latin by code unit.
    expect(
      menuSellableRefWithChoices('x', null, [
        { groupId: 'top', optionId: 'पनीर' },
        { groupId: 'top', optionId: 'paneer' },
      ]),
    ).toBe('menu:x@~top=paneer~top=पनीर');
    // 'B' (66) comes before 'a' (97) by code unit; localeCompare would put 'a' first.
    expect(
      menuSellableRefWithChoices('x', null, [
        { groupId: 'g', optionId: 'a' },
        { groupId: 'g', optionId: 'B' },
      ]),
    ).toBe('menu:x@~g=B~g=a');
  });

  it('hindiPortionAndOptionBuildTheSameRef', () => {
    expect(menuSellableRefWithChoices('x', 'छोटा', [{ groupId: 'परत', optionId: 'पतली' }])).toBe(
      'menu:x@छोटा~परत=पतली',
    );
  });
});

describe('choicesOfRef', () => {
  it('choicesOfRefReadsThemBack', () => {
    expect(choicesOfRef('menu:x@half~crust=thin~top=paneer')).toEqual([
      { groupId: 'crust', optionId: 'thin' },
      { groupId: 'top', optionId: 'paneer' },
    ]);
    expect(choicesOfRef('menu:x@~crust=thin')).toEqual([{ groupId: 'crust', optionId: 'thin' }]);
    expect(choicesOfRef('menu:x@half')).toEqual([]);
    expect(choicesOfRef('menu:x')).toEqual([]);
    expect(choicesOfRef('inventory:lot1')).toEqual([]);
  });
});

describe('old refs', () => {
  it('lineSellableRefStillHandlesOldRefs', () => {
    expect(lineSellableRef({ sellableRef: 'menu:x@half' })).toBe('menu:x@half');
    expect(lineSellableRef({ menuItemId: 'x' })).toBe('menu:x');
    expect(lineSellableRef({ inventoryId: 'lot1' })).toBe('inventory:lot1');
    expect(menuItemIdFromSellableRef('menu:x@half')).toBe('x');
    expect(menuRateIdFromSellableRef('menu:x@half')).toBe('half');
    expect(menuRateIdFromSellableRef('menu:x')).toBeNull();
    // The portion runs only to the first `~`; a dish with extras and no portion has none.
    expect(menuItemIdFromSellableRef('menu:x@half~crust=thin')).toBe('x');
    expect(menuRateIdFromSellableRef('menu:x@half~crust=thin')).toBe('half');
    expect(menuRateIdFromSellableRef('menu:x@~crust=thin')).toBeNull();
  });
});
