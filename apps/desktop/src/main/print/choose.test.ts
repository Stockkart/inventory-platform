import { describe, expect, it } from 'vitest';
import { choosePrinter, isVirtualPrinter } from './choose';

const printers = [
  { name: 'TVS RP3200', isDefault: false, isVirtual: false },
  { name: 'HP Laser', isDefault: true, isVirtual: false },
];

describe('choosePrinter', () => {
  it('asks when nothing is saved for the type', () => {
    expect(choosePrinter(undefined, undefined, printers)).toEqual({ ask: 'not-chosen' });
  });
  it('uses the saved printer, not the Windows default', () => {
    expect(choosePrinter(undefined, { kind: 'named', name: 'TVS RP3200' }, printers)).toEqual({
      printer: 'TVS RP3200',
    });
  });
  it('never falls back to another printer when the saved one is gone', () => {
    expect(choosePrinter(undefined, { kind: 'named', name: 'TSC TE244' }, printers)).toEqual({
      ask: 'missing',
      saved: 'TSC TE244',
    });
  });
  it('follows Windows when "Windows default" was chosen', () => {
    expect(choosePrinter(undefined, { kind: 'windows-default' }, printers)).toEqual({
      printer: 'HP Laser',
    });
  });
  it('refuses a virtual default, which would open a save window', () => {
    const pdf = [{ name: 'Microsoft Print to PDF', isDefault: true, isVirtual: true }];
    expect(choosePrinter(undefined, { kind: 'windows-default' }, pdf)).toEqual({ ask: 'virtual' });
  });
  it('lets a one-off choice win over the saved printer', () => {
    expect(choosePrinter('HP Laser', { kind: 'named', name: 'TVS RP3200' }, printers)).toEqual({
      printer: 'HP Laser',
    });
  });
  it('knows the Windows printers that write files', () => {
    for (const name of [
      'Microsoft Print to PDF',
      'Microsoft XPS Document Writer',
      'Fax',
      'OneNote (Desktop)',
    ]) {
      expect(isVirtualPrinter(name)).toBe(true);
    }
    expect(isVirtualPrinter('TSC TE244')).toBe(false);
  });
});
