/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ExtraGroup, MenuItem } from '@inventory-platform/product/types';
import { ExtrasDialog } from './ExtrasDialog';

const crust: ExtraGroup = {
  id: 'crust',
  name: 'Choose your crust',
  required: true,
  min: 1,
  max: 1,
  options: [
    { id: 'thin', name: 'Thin crust', price: 0 },
    { id: 'thick', name: 'Thick crust', price: 0 },
    { id: 'stuffed', name: 'Stuffed crust', price: 60, available: false },
  ],
};

const toppings: ExtraGroup = {
  id: 'top',
  name: 'Add toppings',
  required: false,
  min: 0,
  max: 2,
  options: [
    { id: 'paneer', name: 'Paneer', price: 40 },
    { id: 'olives', name: 'Olives', price: 30 },
    { id: 'corn', name: 'Corn', price: 20 },
  ],
};

const pizza: MenuItem = {
  id: 'p1',
  name: 'Margherita',
  sellingPrice: 250,
  sellMode: 'menu',
  extraGroupIds: ['crust', 'top'],
};

function renderDialog() {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(
    <ExtrasDialog
      dish={pizza}
      groups={[crust, toppings]}
      portion={null}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  );
  return { onConfirm, onCancel };
}

const addButton = () => screen.getByRole('button', { name: 'Add to order' });

afterEach(() => {
  cleanup();
});

describe('ExtrasDialog', () => {
  it('confirmDisabledUntilRequiredChosen', () => {
    const { onConfirm } = renderDialog();
    expect(screen.getByText('Required · pick 1')).toBeTruthy();
    expect(screen.getByText('Up to 2')).toBeTruthy();
    expect(addButton()).toBeDisabled();
    // An optional topping alone does not satisfy the crust.
    fireEvent.click(screen.getByRole('checkbox', { name: /Paneer/ }));
    expect(addButton()).toBeDisabled();
    fireEvent.click(screen.getByRole('radio', { name: /Thick crust/ }));
    // A radio replaces: picking another crust leaves one crust chosen.
    fireEvent.click(screen.getByRole('radio', { name: /Thin crust/ }));
    expect(addButton()).toBeEnabled();
    fireEvent.click(addButton());
    expect(onConfirm).toHaveBeenCalledWith([
      { groupId: 'crust', optionId: 'thin' },
      { groupId: 'top', optionId: 'paneer' },
    ]);
  });

  it('maxStopsFurtherOptions', () => {
    renderDialog();
    fireEvent.click(screen.getByRole('checkbox', { name: /Paneer/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Olives/ }));
    expect(screen.getByRole('checkbox', { name: /Corn/ })).toBeDisabled();
    // Unticking one frees a slot again.
    fireEvent.click(screen.getByRole('checkbox', { name: /Olives/ }));
    expect(screen.getByRole('checkbox', { name: /Corn/ })).toBeEnabled();
  });

  it('unavailableOptionIsShownDisabled', () => {
    renderDialog();
    const stuffed = screen.getByRole('radio', { name: /Stuffed crust/ });
    expect(stuffed).toBeDisabled();
    expect(screen.getByText(/Sold out/)).toBeTruthy();
  });

  it('shows each option price as the menu states it and no total of its own', () => {
    renderDialog();
    expect(screen.getByRole('checkbox', { name: /Paneer.*\+₹40\.00/ })).toBeTruthy();
    expect(screen.queryByText(/total/i)).toBeNull();
  });

  it('cancels without adding', () => {
    const { onConfirm, onCancel } = renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('optionalPickOneCanBeUntickedBackToNothing', () => {
    const sauce: ExtraGroup = {
      id: 'sauce',
      name: 'Add a dip',
      required: false,
      min: 0,
      max: 1,
      options: [
        { id: 'mayo', name: 'Mayo', price: 10 },
        { id: 'salsa', name: 'Salsa', price: 15 },
      ],
    };
    const onConfirm = vi.fn();
    render(
      <ExtrasDialog
        dish={pizza}
        groups={[sauce]}
        portion={null}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />,
    );
    const mayo = screen.getByRole('checkbox', { name: /Mayo/ });
    fireEvent.click(mayo);
    expect(screen.getByRole('checkbox', { name: /Salsa/ })).toBeDisabled();
    fireEvent.click(mayo);
    expect(mayo).not.toBeChecked();
    expect(addButton()).toBeEnabled();
    fireEvent.click(addButton());
    expect(onConfirm).toHaveBeenCalledWith([]);
  });
});
