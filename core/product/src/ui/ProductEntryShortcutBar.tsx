import { Button } from '@inventory-platform/ui-kit';

export interface ProductEntryShortcutBarProps {
  onAddProduct: () => void;
  onRegister: () => void;
  registerDisabled?: boolean;
  /** True while the registration schema is loading (the F2 handler does nothing then). */
  addDisabled?: boolean;
}

/** Tap equivalents of F2/Alt+N and F10/Ctrl+Enter; the page passes the handlers `usePageShortcuts` runs. */
export function ProductEntryShortcutBar({
  onAddProduct,
  onRegister,
  registerDisabled,
  addDisabled,
}: ProductEntryShortcutBarProps) {
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label="Add product (F2)"
        onClick={onAddProduct}
        disabled={addDisabled}
      >
        Add product
      </Button>
      <Button
        type="button"
        variant="solid"
        size="sm"
        onClick={onRegister}
        aria-label="Register (F10)"
        disabled={registerDisabled}
      >
        Register
      </Button>
    </>
  );
}
