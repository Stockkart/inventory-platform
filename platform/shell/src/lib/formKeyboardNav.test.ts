// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { runFormKeyboardNavigation } from './formKeyboardNav';

function form() {
  document.body.innerHTML = `
    <div id="c">
      <input id="a" type="text" />
      <button id="sel" type="button" data-sk-select="" aria-expanded="false">Not recorded yet</button>
      <input id="b" type="text" />
    </div>`;
  return document.getElementById('c') as HTMLElement;
}

const enter = () => new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });

describe('runFormKeyboardNavigation and the ui-kit Select', () => {
  it('Enter on a closed Select moves to the next field instead of opening it', () => {
    const c = form();
    const sel = document.getElementById('sel') as HTMLButtonElement;
    sel.focus();
    const e = enter();
    runFormKeyboardNavigation(e, c, 'list');
    expect(document.activeElement?.id).toBe('b');
    expect(e.defaultPrevented).toBe(true);
  });

  it('leaves Enter alone on an open Select (its list handles it)', () => {
    const c = form();
    const sel = document.getElementById('sel') as HTMLButtonElement;
    sel.setAttribute('aria-expanded', 'true');
    sel.focus();
    const e = enter();
    runFormKeyboardNavigation(e, c, 'list');
    expect(document.activeElement?.id).toBe('sel');
    expect(e.defaultPrevented).toBe(false);
  });

  it('still moves from an input to the Select and on with Enter', () => {
    const c = form();
    (document.getElementById('a') as HTMLInputElement).focus();
    runFormKeyboardNavigation(enter(), c, 'list');
    expect(document.activeElement?.id).toBe('sel');
    runFormKeyboardNavigation(enter(), c, 'list');
    expect(document.activeElement?.id).toBe('b');
  });
});
