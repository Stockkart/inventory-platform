/** @vitest-environment jsdom */
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ExtraGroup } from '../types/menu';
import { ExtraGroupsEditor } from './ExtraGroupsEditor';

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

/** Holds the groups like the page does and exposes the latest value. */
function renderEditor(initial: ExtraGroup[]) {
  const latest: { groups: ExtraGroup[] } = { groups: initial };
  function Harness() {
    const [groups, setGroups] = useState(initial);
    return (
      <ExtraGroupsEditor
        groups={groups}
        onChange={(next) => {
          latest.groups = next;
          setGroups(next);
        }}
      />
    );
  }
  render(<Harness />);
  return latest;
}

afterEach(() => {
  cleanup();
});

describe('ExtraGroupsEditor', () => {
  it('addGroupWithOptions', () => {
    const latest = renderEditor([]);
    fireEvent.click(screen.getByRole('button', { name: 'Add extra group' }));
    fireEvent.change(screen.getByLabelText('Name of extra group 1'), {
      target: { value: 'Add toppings' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add option to Add toppings' }));
    fireEvent.change(screen.getByLabelText('Option 1 name in Add toppings'), {
      target: { value: 'Paneer' },
    });
    fireEvent.change(screen.getByLabelText('Option 1 price in Add toppings'), {
      target: { value: '40' },
    });
    // No id is made up here: the server derives one from the name on save.
    expect(latest.groups).toEqual([
      {
        name: 'Add toppings',
        required: false,
        min: 0,
        max: 1,
        options: [{ name: 'Paneer', price: 40 }],
      },
    ]);
  });

  it('requiredGroupSetsMinOne', () => {
    const latest = renderEditor([{ ...crust, required: false, min: 0, max: 2 }]);
    fireEvent.click(screen.getByLabelText('Required for Choose your crust'));
    expect(latest.groups[0]).toMatchObject({ required: true, min: 1, max: 1 });
  });

  it('optionalGroupSetsMaxN', () => {
    const latest = renderEditor([crust]);
    fireEvent.click(screen.getByLabelText('Required for Choose your crust'));
    fireEvent.change(screen.getByLabelText('Most picks for Choose your crust'), {
      target: { value: '3' },
    });
    expect(latest.groups[0]).toMatchObject({ required: false, min: 0, max: 3 });
  });

  it('renameKeepsIds', () => {
    const latest = renderEditor([crust]);
    fireEvent.change(screen.getByLabelText('Name of extra group 1'), {
      target: { value: 'Crust base' },
    });
    fireEvent.change(screen.getByLabelText('Option 1 name in Crust base'), {
      target: { value: 'Thin' },
    });
    expect(latest.groups[0].id).toBe('crust');
    expect(latest.groups[0].name).toBe('Crust base');
    expect(latest.groups[0].options[0]).toEqual({ id: 'thin', name: 'Thin', price: 0 });
  });

  it('soldOutOptionToggle', () => {
    const latest = renderEditor([crust]);
    fireEvent.click(screen.getByLabelText('Thick crust available'));
    expect(latest.groups[0].options[1]).toMatchObject({ id: 'thick', available: false });
    fireEvent.click(screen.getByLabelText('Thick crust available'));
    expect(latest.groups[0].options[1]).toMatchObject({ id: 'thick', available: true });
  });

  it('removes a group and an option', () => {
    const latest = renderEditor([crust]);
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove Thin crust from Choose your crust' }),
    );
    expect(latest.groups[0].options.map((o) => o.id)).toEqual(['thick']);
    fireEvent.click(screen.getByRole('button', { name: 'Delete group' }));
    expect(latest.groups).toEqual([]);
  });

  it('choosingAVegMarkPutsItOnTheOption', () => {
    const latest = renderEditor([crust]);
    const marks = screen.getByRole('group', { name: 'Food type for Thick crust' });
    fireEvent.click(within(marks).getByRole('button', { name: 'Non-veg' }));
    expect(latest.groups[0].options[1]).toEqual({
      id: 'thick',
      name: 'Thick crust',
      price: 0,
      foodType: 'NON_VEG',
    });
    // Back to Not set leaves no mark behind.
    fireEvent.click(within(marks).getByRole('button', { name: 'Not set' }));
    expect(latest.groups[0].options[1].foodType).toBeUndefined();
  });

  it('showsAStoredMarkAndLeavesAnUnmarkedOptionUnmarked', () => {
    const latest = renderEditor([
      { ...crust, options: [{ ...crust.options[0], foodType: 'VEG' }, crust.options[1]] },
    ]);
    const thin = screen.getByRole('group', { name: 'Food type for Thin crust' });
    expect(within(thin).getByRole('button', { name: 'Veg' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    const thick = screen.getByRole('group', { name: 'Food type for Thick crust' });
    expect(
      within(thick).getByRole('button', { name: 'Not set' }).getAttribute('aria-pressed'),
    ).toBe('true');
    fireEvent.change(screen.getByLabelText('Option 2 name in Choose your crust'), {
      target: { value: 'Thick' },
    });
    expect(latest.groups[0].options[1]).toEqual({ id: 'thick', name: 'Thick', price: 0 });
  });
});
