import type {
  HTMLAttributes,
  ReactNode,
  TdHTMLAttributes,
  ThHTMLAttributes,
  TableHTMLAttributes,
} from 'react';
import { cn } from '../utils/cn';
import { CenteredLoader } from '../feedback/CenteredLoader';
import styles from './data-display.module.css';

export type TableProps = TableHTMLAttributes<HTMLTableElement> & {
  /**
   * `true`: phone only (under 768px), each row becomes a card; pair with `label` on each TableCell.
   * `'entry'`: cards below 1024px or on touch, following the saved Grid/Cards choice (`EntryLayoutSwitch`).
   */
  cards?: boolean | 'entry';
};

export function Table({ className, children, cards, ...rest }: TableProps) {
  return (
    <div className={styles.tableWrap}>
      <table
        className={cn(
          styles.table,
          cards === 'entry' ? styles.tableCardsEntry : cards && styles.tableCards,
          className,
        )}
        {...rest}
      >
        {children}
      </table>
    </div>
  );
}

export function TableHead(props: HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn(styles.thead, props.className)} {...props} />;
}

export function TableBody(props: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody {...props} />;
}

export function TableRow(props: HTMLAttributes<HTMLTableRowElement>) {
  return <tr {...props} />;
}

export function TableHeaderCell(props: ThHTMLAttributes<HTMLTableCellElement>) {
  return <th className={cn(styles.th, props.className)} {...props} />;
}

export function TableCell({
  label,
  className,
  ...rest
}: TdHTMLAttributes<HTMLTableCellElement> & { label?: string }) {
  // data-span marks a full-row cell (expansion panel) so entry cards can render it without card chrome.
  return (
    <td
      className={cn(styles.td, className)}
      data-label={label}
      data-span={rest.colSpan && rest.colSpan > 1 ? 'full' : undefined}
      {...rest}
    />
  );
}

export interface TableStatusRowProps extends TdHTMLAttributes<HTMLTableCellElement> {
  colSpan: number;
}

export function TableLoadingRow({
  colSpan,
  label = 'Loading…',
  className,
  minHeight = '4rem',
  ...rest
}: TableStatusRowProps & { label?: string; minHeight?: string }) {
  return (
    <TableRow>
      <td colSpan={colSpan} className={cn(styles.statusCell, className)} {...rest}>
        <CenteredLoader label={label} size="sm" minHeight={minHeight} />
      </td>
    </TableRow>
  );
}

export function TableEmptyRow({
  colSpan,
  message = 'No results.',
  className,
  minHeight,
  ...rest
}: TableStatusRowProps & { message?: string; minHeight?: string }) {
  return (
    <TableRow>
      <td colSpan={colSpan} className={cn(styles.statusCell, className)} {...rest}>
        <div className={styles.statusMessage} style={minHeight ? { minHeight } : undefined}>
          {message}
        </div>
      </td>
    </TableRow>
  );
}

export function Card({
  className,
  children,
  selected,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { selected?: boolean }) {
  return (
    <div className={cn(styles.card, selected && styles.cardSelected, className)} {...rest}>
      {children}
    </div>
  );
}

export function CardHeader({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn(styles.cardHeader, className)} {...rest}>
      {children}
    </div>
  );
}

export function CardBody({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn(styles.cardBody, className)} {...rest}>
      {children}
    </div>
  );
}

export function CardFooter({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn(styles.cardFooter, className)} {...rest}>
      {children}
    </div>
  );
}

export interface TabsProps {
  value: string;
  onChange: (value: string) => void;
  items: Array<{ value: string; label: ReactNode; panel: ReactNode }>;
  className?: string;
}

export function Tabs({ value, onChange, items, className }: TabsProps) {
  const active = items.find((item) => item.value === value) ?? items[0];

  return (
    <div className={cn(styles.tabs, className)}>
      <div className={styles.tabList} role="tablist">
        {items.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={item.value === value}
            className={cn(styles.tab, item.value === value && styles.tabActive)}
            onClick={() => onChange(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className={styles.tabPanel} role="tabpanel">
        {active?.panel}
      </div>
    </div>
  );
}
