import { describe, expect, it } from 'vitest';
import { classifyInput } from './shortcuts';

const down = (
  key: string,
  mods: Partial<{ control: boolean; meta: boolean; alt: boolean; shift: boolean }> = {},
) => ({
  type: 'keyDown' as const,
  key,
  control: false,
  meta: false,
  alt: false,
  shift: false,
  ...mods,
});

describe('classifyInput on Windows', () => {
  it('reloads on F5 and Ctrl+R', () => {
    expect(classifyInput(down('F5'), 'win32')).toBe('reload');
    expect(classifyInput(down('r', { control: true }), 'win32')).toBe('reload');
    expect(classifyInput(down('R', { control: true, shift: true }), 'win32')).toBe('reload');
  });

  it('toggles full screen on F11', () => {
    expect(classifyInput(down('F11'), 'win32')).toBe('fullscreen');
  });

  it('swallows the tab chords', () => {
    for (const k of ['w', 'n', 't']) {
      expect(classifyInput(down(k, { control: true }), 'win32')).toBe('swallow');
      expect(classifyInput(down(k.toUpperCase(), { control: true, shift: true }), 'win32')).toBe(
        'swallow',
      );
    }
  });

  it('opens devtools only on Ctrl+Alt+Shift+I', () => {
    expect(classifyInput(down('I', { control: true, alt: true, shift: true }), 'win32')).toBe(
      'devtools',
    );
    expect(classifyInput(down('I', { control: true, shift: true }), 'win32')).toBe('pass');
  });

  it('passes every existing app shortcut and the keys a browser would keep', () => {
    expect(classifyInput(down('k', { control: true }), 'win32')).toBe('pass'); // quick nav
    expect(classifyInput(down('b', { control: true }), 'win32')).toBe('pass'); // sidebar
    expect(classifyInput(down('?', { shift: true }), 'win32')).toBe('pass'); // help
    expect(classifyInput(down('c', { alt: true }), 'win32')).toBe('pass'); // calculator
    expect(classifyInput(down('F2'), 'win32')).toBe('pass'); // favourite page
    expect(classifyInput(down('F10'), 'win32')).toBe('pass');
    expect(classifyInput(down('p', { control: true }), 'win32')).toBe('pass'); // free for printing
    expect(classifyInput(down('F5', { control: true }), 'win32')).toBe('pass');
  });

  it('ignores key-up events', () => {
    expect(classifyInput({ ...down('F5'), type: 'keyUp' }, 'win32')).toBe('pass');
  });
});

describe('classifyInput on Mac', () => {
  it('uses Cmd as the modifier and Ctrl+Cmd+F for full screen', () => {
    expect(classifyInput(down('r', { meta: true }), 'darwin')).toBe('reload');
    expect(classifyInput(down('r', { control: true }), 'darwin')).toBe('pass');
    expect(classifyInput(down('w', { meta: true }), 'darwin')).toBe('swallow');
    expect(classifyInput(down('f', { meta: true, control: true }), 'darwin')).toBe('fullscreen');
    expect(classifyInput(down('f', { meta: true }), 'darwin')).toBe('pass');
  });
});
