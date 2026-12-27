import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readSettings, saveSelection } from './settings';

let dir: string;
let file: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'print-settings-'));
  file = join(dir, 'printers.json');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('print settings file', () => {
  it('is empty when missing or corrupt', () => {
    expect(readSettings(file)).toEqual({});
    writeFileSync(file, '{not json');
    expect(readSettings(file)).toEqual({});
  });
  it('keeps one choice per type and forgets on null', () => {
    saveSelection(file, 'bill', { kind: 'named', name: 'TVS' });
    saveSelection(file, 'sheet', { kind: 'windows-default' });
    expect(readSettings(file)).toEqual({
      bill: { kind: 'named', name: 'TVS' },
      sheet: { kind: 'windows-default' },
    });
    saveSelection(file, 'bill', null);
    expect(readSettings(file)).toEqual({ sheet: { kind: 'windows-default' } });
  });
  it('drops entries that are not a printer choice', () => {
    writeFileSync(
      file,
      JSON.stringify({ bill: { kind: 'named' }, other: 1, label: { kind: 'named', name: 'TSC' } }),
    );
    expect(readSettings(file)).toEqual({ label: { kind: 'named', name: 'TSC' } });
  });
});
