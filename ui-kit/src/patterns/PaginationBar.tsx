import type { ReactNode, KeyboardEvent } from 'react';
import { cn } from '../utils/cn';
import { Button } from '../forms/Button';
import { Select } from '../forms/Select';
import { Input } from '../forms/Input';
import { Text } from '../layout/Text';
import { Stack } from '../layout/Stack';
import { Inline } from '../layout/Stack';
import { VisuallyHidden } from '../layout/VisuallyHidden';
import { Modal } from '../overlay/Modal';
import { Alert } from '../feedback/Alert';
import styles from './patterns.module.css';

export type PaginationBarProps = {
  page: number;
  onPageChange: (nextPageZeroBased: number) => void;
  disabled?: boolean;
  totalPages?: number;
  totalItems?: number;
  middleContent?: ReactNode;
  prevDisabled?: boolean;
  nextDisabled?: boolean;
  pageSize?: number;
  pageSizeOptions?: readonly number[];
  onPageSizeChange?: (size: number) => void;
  pageSizeLabel?: string;
  compact?: boolean;
  className?: string;
  'aria-label'?: string;
};

export function PaginationBar({
  page,
  onPageChange,
  disabled,
  totalPages,
  totalItems,
  middleContent,
  prevDisabled,
  nextDisabled,
  pageSize,
  pageSizeOptions,
  onPageSizeChange,
  pageSizeLabel = 'Rows per page',
  compact,
  className,
  'aria-label': ariaLabel = 'Pagination',
}: PaginationBarProps) {
  const safeTotalPages = totalPages !== undefined ? Math.max(1, totalPages) : undefined;

  const d = disabled === true;
  const prevIsDisabled = prevDisabled ?? (d || page <= 0);
  const nextIsDisabled =
    nextDisabled ??
    (d || (safeTotalPages !== undefined && (safeTotalPages <= 1 || page >= safeTotalPages - 1)));

  const middle: ReactNode =
    middleContent ??
    (safeTotalPages !== undefined ? (
      <Text variant="caption" className={styles.pageInfo}>
        Page {page + 1} of {safeTotalPages}
        {totalItems != null ? ` • ${totalItems} total` : ''}
      </Text>
    ) : (
      <Text variant="caption" className={styles.pageInfo}>
        Page {page + 1}
      </Text>
    ));

  const showSizeSelect =
    typeof pageSize === 'number' &&
    typeof onPageSizeChange === 'function' &&
    (pageSizeOptions?.length ?? 0) > 0;

  return (
    <nav className={cn(styles.wrapper, className)} aria-label={ariaLabel}>
      <Inline className={cn(styles.bar, compact && styles.barCompact)} justify="end">
        <Button
          variant="outline"
          size="sm"
          disabled={prevIsDisabled}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </Button>
        {middle}
        <Button
          variant="outline"
          size="sm"
          disabled={nextIsDisabled}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
        {showSizeSelect ? (
          <label className={styles.pageSizeLabel}>
            <VisuallyHidden>{pageSizeLabel}</VisuallyHidden>
            <Select
              value={String(pageSize)}
              disabled={disabled}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
            >
              {pageSizeOptions!.map((n) => (
                <option key={n} value={n}>
                  {n} / page
                </option>
              ))}
            </Select>
          </label>
        ) : null}
      </Inline>
    </nav>
  );
}

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <Stack className={cn(styles.emptyState, className)} align="center">
      <Text variant="title">{title}</Text>
      {description ? <Text color="secondary">{description}</Text> : null}
      {action}
    </Stack>
  );
}

export interface PageHeaderProps {
  /** Prefer the shell navbar title on dashboard routes; omit here to avoid a duplicate H1. */
  title?: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
  /** Phone only: the shell header already names the page, so drop the big repeat (kept for screen readers). */
  hideTitleOnPhone?: boolean;
}

export function PageHeader({
  title,
  description,
  actions,
  className,
  hideTitleOnPhone,
}: PageHeaderProps) {
  if (!title && !description && !actions) {
    return null;
  }

  return (
    <div className={cn(styles.pageHeader, !title && styles.pageHeaderCompact, className)}>
      {title || description ? (
        <Stack gap="xs">
          {title ? (
            <Text variant="heading2" className={hideTitleOnPhone ? styles.phoneHidden : undefined}>
              {title}
            </Text>
          ) : null}
          {description ? (
            <Text color="secondary" variant={title ? 'body' : 'caption'}>
              {description}
            </Text>
          ) : null}
        </Stack>
      ) : null}
      {actions ? <div className={styles.pageHeaderActions}>{actions}</div> : null}
    </div>
  );
}

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  onSearch?: () => void;
  placeholder?: string;
  searchLabel?: string;
  showSearchButton?: boolean;
  /** Fill available width in a toolbar (drops the default max-width). */
  grow?: boolean;
  /** Search action button style. Defaults to outline. */
  buttonVariant?: 'solid' | 'outline' | 'ghost' | 'brand';
  /** Optional leading icon inside the field. */
  leadingIcon?: ReactNode;
  /** Borderless field for use inside a shared filter shell. */
  flush?: boolean;
  className?: string;
  disabled?: boolean;
  /** Accessible name of the search box (the placeholder alone is not a label). */
  'aria-label'?: string;
}

export function SearchInput({
  value,
  onChange,
  onSearch,
  placeholder = 'Search…',
  searchLabel = 'Search',
  showSearchButton = false,
  grow = false,
  buttonVariant = 'outline',
  leadingIcon,
  flush = false,
  className,
  disabled,
  'aria-label': ariaLabel,
}: SearchInputProps) {
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && onSearch) {
      e.preventDefault();
      onSearch();
    }
  };

  const input = leadingIcon ? (
    <div className={styles.searchField}>
      <span className={styles.searchFieldIcon} aria-hidden>
        {leadingIcon}
      </span>
      <Input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={ariaLabel}
        className={styles.searchFieldInput}
      />
    </div>
  ) : (
    <Input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={handleKeyDown}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cn(styles.searchInput, grow && !showSearchButton && styles.searchToolbarGrow)}
    />
  );

  if (!showSearchButton) {
    return <div className={cn(grow && styles.searchToolbarGrow, className)}>{input}</div>;
  }

  return (
    <div
      className={cn(
        styles.searchToolbar,
        grow && styles.searchToolbarGrow,
        flush && styles.searchToolbarFlush,
        className,
      )}
    >
      {input}
      <Button type="button" variant={buttonVariant} disabled={disabled} onClick={onSearch}>
        {searchLabel}
      </Button>
    </div>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  loading,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onCancel} size="sm">
      <Modal.Header title={title} onClose={onCancel} />
      <Modal.Body>{message}</Modal.Body>
      <Modal.Footer>
        <Button variant="ghost" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button variant="danger" loading={loading} onClick={() => void onConfirm()}>
          {confirmLabel}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

export interface EditModalProps {
  open: boolean;
  title: string;
  error?: string | null;
  children: ReactNode;
  saving?: boolean;
  saveLabel?: string;
  onClose: () => void;
  onCancel: () => void;
  onSave: () => void | Promise<void>;
}

export function EditModal({
  open,
  title,
  error,
  children,
  saving = false,
  saveLabel = 'Save',
  onClose,
  onCancel,
  onSave,
}: EditModalProps) {
  return (
    <Modal open={open} onClose={onClose} size="md">
      <Modal.Header title={title} onClose={onClose} />
      <Modal.Body>
        {error ? <Alert variant="danger">{error}</Alert> : null}
        {children}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button variant="solid" loading={saving} onClick={() => void onSave()}>
          {saving ? 'Saving…' : saveLabel}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
