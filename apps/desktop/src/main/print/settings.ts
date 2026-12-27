/** Printer choices of this Windows login, one JSON file in the app's data folder. */
import { readFileSync, writeFileSync } from 'node:fs';
import type {
  PrintDocumentType,
  PrinterSelection,
  PrintSettings,
} from '@inventory-platform/device';

export const DOCUMENT_TYPES: readonly PrintDocumentType[] = ['bill', 'kitchen', 'label', 'sheet'];

export function isSelection(value: unknown): value is PrinterSelection {
  const selection = value as { kind?: unknown; name?: unknown } | null;
  if (selection?.kind === 'windows-default') return true;
  return selection?.kind === 'named' && typeof selection.name === 'string' && selection.name !== '';
}

export function readSettings(file: string): PrintSettings {
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
    const settings: PrintSettings = {};
    for (const type of DOCUMENT_TYPES) {
      const selection = raw[type];
      if (isSelection(selection)) settings[type] = selection;
    }
    return settings;
  } catch {
    return {};
  }
}

export function saveSelection(
  file: string,
  type: PrintDocumentType,
  selection: PrinterSelection | null,
): PrintSettings {
  const settings = readSettings(file);
  if (selection) settings[type] = selection;
  else delete settings[type];
  writeFileSync(file, JSON.stringify(settings, null, 2));
  return settings;
}
