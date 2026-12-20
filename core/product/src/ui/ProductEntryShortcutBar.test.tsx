/** @vitest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProductEntryShortcutBar } from './ProductEntryShortcutBar';

describe('ProductEntryShortcutBar', () => {
  it('calls the add and register handlers', () => {
    const add = vi.fn();
    const reg = vi.fn();
    render(<ProductEntryShortcutBar onAddProduct={add} onRegister={reg} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add product (F2)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Register (F10)' }));
    expect(add).toHaveBeenCalledTimes(1);
    expect(reg).toHaveBeenCalledTimes(1);
  });

  it('disables Add product while the schema loads', () => {
    const add = vi.fn();
    render(<ProductEntryShortcutBar onAddProduct={add} onRegister={vi.fn()} addDisabled />);
    fireEvent.click(screen.getByRole('button', { name: 'Add product (F2)' }));
    expect(add).not.toHaveBeenCalled();
  });

  it('disables Register when told to', () => {
    const reg = vi.fn();
    render(<ProductEntryShortcutBar onAddProduct={vi.fn()} onRegister={reg} registerDisabled />);
    fireEvent.click(screen.getByRole('button', { name: 'Register (F10)' }));
    expect(reg).not.toHaveBeenCalled();
  });
});
