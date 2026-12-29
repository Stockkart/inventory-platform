import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TableSellHeader, type TableSellHeaderProps } from './TableSellHeader';

afterEach(cleanup);

function show(props: Partial<TableSellHeaderProps> = {}) {
  const handlers = { onDineIn: vi.fn(), onNewBill: vi.fn(), onCancelBill: vi.fn() };
  render(
    <TableSellHeader
      table={{ tableId: 't1', tableName: 'T1', multiple: true }}
      canAddBill
      canCancel
      busy={false}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}
const button = (name: string) => screen.queryByRole('button', { name });

describe('TableSellHeader', () => {
  it('names the table and goes back to Dine In', () => {
    const { onDineIn } = show();
    expect(screen.getByRole('heading', { name: 'T1' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Dine In' }));
    expect(onDineIn).toHaveBeenCalledTimes(1);
  });

  it('offers New bill and Cancel bill only when they are allowed', () => {
    show({ canAddBill: false, canCancel: false });
    expect(button('New bill')).toBeNull();
    expect(button('Cancel bill')).toBeNull();
    cleanup();
    const { onNewBill } = show();
    fireEvent.click(screen.getByRole('button', { name: 'New bill' }));
    expect(onNewBill).toHaveBeenCalledTimes(1);
  });

  it('cancels the bill only after a confirm', () => {
    const { onCancelBill } = show();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel bill' }));
    fireEvent.click(screen.getByRole('button', { name: 'Keep bill' }));
    expect(onCancelBill).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel bill' }));
    const all = screen.getAllByRole('button', { name: 'Cancel bill' });
    fireEvent.click(all[all.length - 1]);
    expect(onCancelBill).toHaveBeenCalledTimes(1);
  });

  it('is disabled while one of its actions runs', () => {
    show({ busy: true });
    for (const name of ['Dine In', 'New bill', 'Cancel bill']) expect(button(name)).toBeDisabled();
  });
});
