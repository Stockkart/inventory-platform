import { describe, expect, it } from 'vitest';
import { readPrinterState, readPrinters } from './status';

describe('readPrinterState', () => {
  it('reads an unplugged printer as offline', () => {
    // Seen on a TSC TE244 with the cable out: only WorkOffline changes.
    expect(readPrinterState({ printer: { WorkOffline: true }, jobs: [] })).toEqual({
      offline: true,
      problem: null,
      jobs: [],
    });
  });
  it('names a fault the driver reports', () => {
    const state = readPrinterState({
      printer: { DetectedErrorState: 4 },
      jobs: [{ DocumentName: 'INV-1' }],
    });
    expect(state.problem).toBe('The printer is out of paper.');
    expect(state.jobs).toEqual(['INV-1']);
  });
  it('treats an unreadable answer as no known fault', () => {
    expect(readPrinterState({ error: 'x' })).toEqual({ offline: false, problem: null, jobs: [] });
  });
});

describe('readPrinters', () => {
  it('marks the default and virtual printers, for one printer or many', () => {
    expect(readPrinters({ Name: 'Microsoft Print to PDF', Default: true })).toEqual([
      { name: 'Microsoft Print to PDF', isDefault: true, isVirtual: true },
    ]);
    expect(readPrinters([{ Name: 'TVS', Default: false }])).toEqual([
      { name: 'TVS', isDefault: false, isVirtual: false },
    ]);
    expect(readPrinters({ error: 'x' })).toEqual([]);
  });
});
