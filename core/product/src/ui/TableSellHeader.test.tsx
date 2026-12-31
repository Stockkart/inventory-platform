import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TableSellHeader, type TableSellHeaderProps } from './TableSellHeader';

afterEach(cleanup);

function show(props: Partial<TableSellHeaderProps> = {}) {
  const handlers = {
    onDineIn: vi.fn(),
    onNewBill: vi.fn(),
    onCancelBill: vi.fn(),
    onClearCart: vi.fn(),
  };
  render(
    <TableSellHeader
      table={{ tableId: 't1', tableName: 'T1', multiple: true }}
      canAddBill
      canCancel
      canClear
      busy={false}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}
const button = (name: string) => screen.queryByRole('button', { name });
const more = () => screen.getByRole('button', { name: 'More for T1' });
const item = (name: string) => screen.queryByRole('menuitem', { name });
const names = () => screen.getAllByRole('menuitem').map((el) => el.textContent);

describe('TableSellHeader', () => {
  it('names the table and goes back to Dine In', () => {
    const { onDineIn } = show();
    expect(screen.getByRole('heading', { name: 'T1' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Dine In' }));
    expect(onDineIn).toHaveBeenCalledTimes(1);
  });

  it('as the order panel header it reads "Tables" and has a ✕; both go back (E6)', () => {
    const { onDineIn } = show({ inPanel: true });
    expect(button('Dine In')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Tables' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close T1' }));
    expect(onDineIn).toHaveBeenCalledTimes(2);
    expect(more()).toBeInTheDocument();
  });

  it('has no ✕ as a page header', () => {
    show();
    expect(button('Close T1')).toBeNull();
  });

  it('keeps New bill, Clear cart and Cancel bill in one menu, not as buttons (C4)', () => {
    const { onNewBill, onClearCart } = show();
    for (const name of ['New bill', 'Clear cart', 'Cancel bill']) expect(button(name)).toBeNull();
    expect(item('New bill')).toBeNull();
    fireEvent.click(more());
    expect(more()).toHaveAttribute('aria-expanded', 'true');
    expect(names()).toEqual(['New bill', 'Clear cart', 'Cancel bill']);
    fireEvent.click(screen.getByRole('menuitem', { name: 'New bill' }));
    expect(onNewBill).toHaveBeenCalledTimes(1);
    expect(item('New bill')).toBeNull();
    fireEvent.click(more());
    fireEvent.click(screen.getByRole('menuitem', { name: 'Clear cart' }));
    expect(onClearCart).toHaveBeenCalledTimes(1);
  });

  it('lists only what is allowed, and shows no menu when nothing is', () => {
    show({ canAddBill: false, canClear: false });
    fireEvent.click(more());
    expect(names()).toEqual(['Cancel bill']);
    cleanup();
    show({ canAddBill: false, canCancel: false, canClear: false });
    expect(button('More for T1')).toBeNull();
  });

  it('closes on Esc and gives the focus back to its button', () => {
    show();
    fireEvent.click(more());
    expect(screen.getByRole('menuitem', { name: 'New bill' })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'New bill' }), { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem', { name: 'Clear cart' })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Clear cart' }), { key: 'Escape' });
    expect(item('Clear cart')).toBeNull();
    expect(more()).toHaveFocus();
  });

  it('cancels the bill only after a confirm', () => {
    const { onCancelBill } = show();
    fireEvent.click(more());
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cancel bill' }));
    fireEvent.click(screen.getByRole('button', { name: 'Keep bill' }));
    expect(onCancelBill).not.toHaveBeenCalled();
    fireEvent.click(more());
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cancel bill' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel bill' }));
    expect(onCancelBill).toHaveBeenCalledTimes(1);
  });

  it('is disabled while one of its actions runs', () => {
    show({ busy: true });
    expect(button('Dine In')).toBeDisabled();
    fireEvent.click(more());
    for (const el of screen.getAllByRole('menuitem')) expect(el).toBeDisabled();
  });

  it("adds the board's own lines after its own (cafe-dine-in-ux H3)", () => {
    const onMove = vi.fn();
    show({ moreItems: [{ id: 'move', label: 'Move to another table', onSelect: onMove }] });
    fireEvent.click(more());
    expect(names()).toEqual(['New bill', 'Clear cart', 'Cancel bill', 'Move to another table']);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move to another table' }));
    expect(onMove).toHaveBeenCalledTimes(1);
  });
});
