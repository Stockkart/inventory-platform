/**
 * The few keys the shell handles before the page sees them. Everything else passes through, so
 * every shortcut the web app has (Ctrl+K, Ctrl+B, `?`, Alt+C, F-key favourites) works unchanged,
 * and keys a browser would keep (F-keys, Ctrl+P) now reach the page too.
 *
 * `classifyInput` is pure so the table is testable; `installShortcuts` wires it to Electron.
 */
import type { BrowserWindow, Input } from 'electron';

export type ShortcutAction = 'reload' | 'fullscreen' | 'devtools' | 'swallow' | 'pass';

type InputLike = Pick<Input, 'type' | 'key' | 'control' | 'meta' | 'alt' | 'shift'>;

export function classifyInput(input: InputLike, platform: NodeJS.Platform): ShortcutAction {
  if (input.type !== 'keyDown') return 'pass';
  const mod = platform === 'darwin' ? input.meta : input.control;
  const key = input.key.length === 1 ? input.key.toLowerCase() : input.key;

  if (mod && input.alt && input.shift && key === 'i') return 'devtools';
  // Plain Ctrl+Alt+Shift+I above is the only devtools chord; the browser habit Ctrl+Shift+I is a
  // dead key in release builds (handled by the default-menu removal, nothing to do here).

  if (key === 'F5' && !mod && !input.alt && !input.shift) return 'reload';
  if (mod && !input.alt && key === 'r') return 'reload';

  if (key === 'F11' && !mod && !input.alt && !input.shift) return 'fullscreen';
  // Mac has no F11 for apps (Mission Control / media keys); Ctrl+Cmd+F is the system convention.
  if (
    platform === 'darwin' &&
    input.meta &&
    input.control &&
    !input.alt &&
    !input.shift &&
    key === 'f'
  ) {
    return 'fullscreen';
  }

  if (mod && !input.alt && (key === 'w' || key === 'n' || key === 't')) return 'swallow';

  return 'pass';
}

export function installShortcuts(win: BrowserWindow, platform: NodeJS.Platform = process.platform) {
  win.webContents.on('before-input-event', (event, input) => {
    const action = classifyInput(input, platform);
    switch (action) {
      case 'reload':
        event.preventDefault();
        win.webContents.reload();
        break;
      case 'fullscreen':
        event.preventDefault();
        win.setFullScreen(!win.isFullScreen());
        break;
      case 'devtools':
        event.preventDefault();
        win.webContents.toggleDevTools();
        break;
      case 'swallow':
        event.preventDefault();
        break;
      case 'pass':
        break;
    }
  });
}
