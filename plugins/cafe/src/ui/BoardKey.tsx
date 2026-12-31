import { useState } from 'react';
import { Smartphone } from 'lucide-react';
import { Box, Button, Icon, cn, productChrome } from '@inventory-platform/ui-kit';

/** Remembered on this device (cafe-dine-in-ux F7). */
export const BOARD_KEY_HIDDEN = 'sk.cafe.boardKeyHidden';

function readHidden(): boolean {
  try {
    return localStorage.getItem(BOARD_KEY_HIDDEN) === '1';
  } catch {
    return false;
  }
}

/** Whether the board's colour key is shown, and a way to change it that the device remembers. */
export function useBoardKey(): { shown: boolean; setShown: (shown: boolean) => void } {
  const [hidden, setHidden] = useState(readHidden);
  const setShown = (shown: boolean) => {
    setHidden(!shown);
    try {
      if (shown) localStorage.removeItem(BOARD_KEY_HIDDEN);
      else localStorage.setItem(BOARD_KEY_HIDDEN, '1');
    } catch {
      // Private mode: the choice lasts until the page is closed.
    }
  };
  return { shown: !hidden, setShown };
}

/** One line above the grid that says what the marks and colours mean (F7). */
export function BoardKey({ onHide }: { onHide: () => void }) {
  return (
    <Box className={productChrome.cafeBoardKey} role="note" aria-label="What the colours mean">
      <Box as="span" className={productChrome.cafeBoardKeyItem}>
        <Icon icon={Smartphone} size={14} aria-hidden />
        Phone: ordered from the guest's phone
      </Box>
      <Box as="span" className={productChrome.cafeBoardKeyItem}>
        <Box
          as="span"
          className={cn(productChrome.cafeBoardKeySwatch, productChrome.cafeBoardKeyRed)}
        />
        Red: needs you
      </Box>
      <Box as="span" className={productChrome.cafeBoardKeyItem}>
        <Box
          as="span"
          className={cn(productChrome.cafeBoardKeySwatch, productChrome.cafeBoardKeyGreen)}
        />
        Green: only payment left
      </Box>
      <Button variant="ghost" size="sm" className={productChrome.cafeBoardKeyHide} onClick={onHide}>
        Hide
      </Button>
    </Box>
  );
}
