import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Table, TableBody, TableCell, TableRow } from './Table';
import { DenseTableCell } from '../patterns/DenseTable';

afterEach(cleanup);

function renderTable(props: { cards?: boolean; label?: string } = {}) {
  const { cards, label } = props;
  return render(
    <Table cards={cards}>
      <TableBody>
        <TableRow>
          <TableCell label={label}>Acme</TableCell>
        </TableRow>
      </TableBody>
    </Table>,
  );
}

describe('Table cards', () => {
  it('TableCell renders data-label', () => {
    renderTable({ label: 'Name' });
    expect(screen.getByText('Acme')).toHaveAttribute('data-label', 'Name');
  });

  it('TableCell without label has no data-label attribute', () => {
    renderTable();
    expect(screen.getByText('Acme')).not.toHaveAttribute('data-label');
  });

  it('Table cards adds tableCards class', () => {
    renderTable({ cards: true });
    expect(screen.getByRole('table').className).toMatch(/tableCards/);
  });

  it('Table without cards has no tableCards class', () => {
    renderTable();
    expect(screen.getByRole('table').className).not.toMatch(/tableCards/);
  });

  it('Table does not forward cards to the DOM', () => {
    renderTable({ cards: true });
    expect(screen.getByRole('table')).not.toHaveAttribute('cards');
  });

  it('DenseTableCell renders data-label', () => {
    render(
      <table>
        <tbody>
          <tr>
            <DenseTableCell label="Qty">3</DenseTableCell>
          </tr>
        </tbody>
      </table>,
    );
    expect(screen.getByText('3')).toHaveAttribute('data-label', 'Qty');
    expect(screen.getByText('3')).not.toHaveAttribute('label');
  });
});
