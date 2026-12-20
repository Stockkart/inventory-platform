import { Button } from '@inventory-platform/ui-kit';

export interface ProductEntryShortcutBarProps {
  onAddProduct: () => void;
  onRegister: () => void;
  registerDisabled?: boolean;
}

/** Tap equivalents of F2/Alt+N and F10/Ctrl+Enter; the page passes the handlers `usePageShortcuts` runs. */
export function ProductEntryShortcutBar({
  onAddProduct,
  onRegister,
  registerDisabled,
}: ProductEntryShortcutBarProps) {
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={onAddProduct}>
        Add product (F2)
      </Button>
      <Button
        type="button"
        variant="solid"
        size="sm"
        onClick={onRegister}
        disabled={registerDisabled}
      >
        Register (F10)
      </Button>
    </>
  );
}
