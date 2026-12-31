import { useState } from 'react';
import {
  Button,
  FormField,
  Input,
  Modal,
  Stack,
  Text,
  ThemeAccentPicker,
  type ThemeAccent,
} from '@inventory-platform/ui-kit';
import { TABLE_NAME_MAX } from '../lib/tableNames';
import type { CafeTable, CafeTableInput } from '../types/tables';

export interface EditTableDialogProps {
  table: CafeTable;
  saving: boolean;
  onSave: (input: CafeTableInput) => void;
  onClose: () => void;
}

/** A table's name and its colour on Dine In, in one place (cafe menu-tables T2). */
export function EditTableDialog({ table, saving, onSave, onClose }: EditTableDialogProps) {
  const [name, setName] = useState(table.name);
  const [color, setColor] = useState<ThemeAccent | null>(table.color ?? null);
  const changed = name.trim() !== table.name || color !== (table.color ?? null);

  const save = () => {
    if (!name.trim() || !changed) return onClose();
    const input: CafeTableInput = {};
    if (name.trim() !== table.name) input.name = name.trim();
    if (color !== (table.color ?? null)) input.color = color ?? '';
    onSave(input);
  };

  return (
    <Modal open onClose={onClose} size="sm" phoneSheet>
      <Modal.Header title={`Edit ${table.name}`} onClose={onClose} />
      <Modal.Body>
        <Stack gap="md">
          <FormField label="Table name" htmlFor="edit-table-name" required>
            <Input
              id="edit-table-name"
              value={name}
              maxLength={TABLE_NAME_MAX}
              autoFocus
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  save();
                }
              }}
            />
          </FormField>
          <Stack gap="xs">
            <Text weight="semibold">Colour on Dine In</Text>
            <ThemeAccentPicker
              size="lg"
              aria-label="Table colour"
              value={color}
              onChange={(next) => setColor(next)}
            />
            <Button
              variant="outline"
              size="sm"
              aria-pressed={color === null}
              onClick={() => setColor(null)}
            >
              No colour
            </Button>
          </Stack>
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button loading={saving} disabled={!name.trim()} onClick={save}>
          Save
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
