import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { Icon } from '../icons';
import { Box } from '../layout';
import { Button } from '../forms';
import { DropdownMenu } from '../overlay';
import { productChrome } from './ProductChrome';

export interface DotsMenuItem {
  id: string;
  label: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
}

export interface DotsMenuProps {
  /** The id of the "⋯" button, which takes focus back when a dialog it opened closes. */
  id?: string;
  /** What the "⋯" button is called: "More for T1, Rahul", "Board options". */
  label: string;
  /** Words beside the dots; without them the button is the dots alone. */
  text?: string;
  items: DotsMenuItem[];
}

/**
 * A "⋯" menu, on the Dine In board and in a table's Sell header (cafe-dine-in-ux A4, A8, C4): the
 * app's dropdown, which here also closes on Esc or a tap outside, and moves with the arrow keys.
 */
export function DotsMenu({ id, label, text, items }: DotsMenuProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuItems = () =>
    Array.from(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
  const trigger = () => root.current?.querySelector<HTMLElement>('[aria-haspopup="menu"]');

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus();
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (!open) return;
    if (event.key === 'Escape') {
      event.stopPropagation();
      setOpen(false);
      trigger()?.focus();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const list = menuItems().filter((el) => !el.hasAttribute('disabled'));
      const at = list.indexOf(document.activeElement as HTMLElement);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      list[(at + step + list.length) % list.length]?.focus();
    }
  };

  return (
    <Box ref={root} className={productChrome.cafeTableMenu} onKeyDown={onKeyDown}>
      <DropdownMenu
        open={open}
        onOpenChange={setOpen}
        items={items}
        trigger={
          <Button
            id={id}
            size="sm"
            variant={text ? 'outline' : 'ghost'}
            className={text ? undefined : productChrome.cafeTableMenuDots}
            aria-label={label}
            aria-haspopup="menu"
            aria-expanded={open}
            leftIcon={<Icon icon={MoreHorizontal} size="sm" aria-hidden />}
          >
            {text}
          </Button>
        }
      />
    </Box>
  );
}
