import { describe, expect, it } from 'vitest';
import { runFormKeyboardNavigation } from './formKeyboardNav';

/** Rows hold different numbers of fields, as on Product Entry (a disabled input, a row button). */
function buildGrid(): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = `
    <table><tbody>
      <tr>
        <td><input id="r0-name" /></td>
        <td><input id="r0-off" disabled /></td>
        <td><input id="r0-qty" /></td>
      </tr>
      <tr>
        <td><button id="r1-wand">w</button><input id="r1-name" /></td>
        <td><input id="r1-off" disabled /></td>
        <td><input id="r1-qty" /></td>
      </tr>
      <tr>
        <td><input id="r2-name" /></td>
        <td><input id="r2-off" disabled /></td>
        <td><input id="r2-qty" /></td>
      </tr>
    </tbody></table>`;
  document.body.replaceChildren(root);
  return root;
}

function press(root: HTMLElement, key: string): string | undefined {
  runFormKeyboardNavigation(new KeyboardEvent('keydown', { key }), root, 'grid');
  return document.activeElement?.id;
}

describe('runFormKeyboardNavigation grid arrows', () => {
  it('ArrowDown stays in the same column across rows with different field counts', () => {
    const root = buildGrid();
    (root.querySelector('#r0-qty') as HTMLElement).focus();
    expect(press(root, 'ArrowDown')).toBe('r1-qty');
    expect(press(root, 'ArrowDown')).toBe('r2-qty');
    expect(press(root, 'ArrowDown')).toBe('r2-qty');
  });

  it('ArrowUp goes back up the same column and stops at the first row', () => {
    const root = buildGrid();
    (root.querySelector('#r2-qty') as HTMLElement).focus();
    expect(press(root, 'ArrowUp')).toBe('r1-qty');
    expect(press(root, 'ArrowUp')).toBe('r0-qty');
    expect(press(root, 'ArrowUp')).toBe('r0-qty');
  });

  it('lands on the first enabled field of the target cell', () => {
    const root = buildGrid();
    (root.querySelector('#r0-name') as HTMLElement).focus();
    expect(press(root, 'ArrowDown')).toBe('r1-wand');
  });
});
