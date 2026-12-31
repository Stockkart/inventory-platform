import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  FormField,
  Input,
  Modal,
  SegmentedControl,
  Text,
  productChrome,
} from '@inventory-platform/ui-kit';
import {
  MAX_TABLES_AT_ONCE,
  TABLE_NAME_MAX,
  nextTableNumber,
  tableRange,
  takenNames,
} from '../lib/tableNames';

type Mode = 'one' | 'many';

export interface AddTablesDialogProps {
  /** Names the shop's tables have now. */
  existing: string[];
  /** Makes the tables in order; resolves with how many were made before any failure. */
  onAdd: (names: string[]) => Promise<number>;
  onClose: () => void;
}

/**
 * Add one table by name, or many in one go ("T13 to T20") (cafe menu-tables T3). Many starts at
 * the number after the highest table with the same start, and skips nothing silently: names
 * already taken are listed and block the press.
 */
export function AddTablesDialog({ existing, onAdd, onClose }: AddTablesDialogProps) {
  const [mode, setMode] = useState<Mode>('many');
  const [name, setName] = useState('');
  const [prefix, setPrefix] = useState('T');
  const [fromText, setFromText] = useState(String(nextTableNumber(existing, 'T')));
  const [toText, setToText] = useState(String(nextTableNumber(existing, 'T') + 3));
  const [busy, setBusy] = useState(false);

  const from = Number(fromText);
  const to = Number(toText);
  const names = mode === 'one' ? (name.trim() ? [name.trim()] : []) : tableRange(prefix, from, to);
  const taken = takenNames(names, existing);
  const tooMany =
    mode === 'many' &&
    Number.isInteger(from) &&
    Number.isInteger(to) &&
    to - from + 1 > MAX_TABLES_AT_ONCE;
  const canAdd = names.length > 0 && taken.length === 0 && !busy;

  const add = async () => {
    if (!canAdd) return;
    setBusy(true);
    const made = await onAdd(names);
    setBusy(false);
    if (made === names.length) onClose();
  };

  const preview =
    names.length > 3 ? `${names[0]}, ${names[1]} … ${names[names.length - 1]}` : names.join(', ');

  return (
    <Modal open onClose={busy ? undefined : onClose} size="sm" phoneSheet>
      <Modal.Header title="Add tables" onClose={busy ? undefined : onClose} />
      <Modal.Body>
        <Box
          as="form"
          className={productChrome.cafeTablesForm}
          onSubmit={(event) => {
            event.preventDefault();
            void add();
          }}
        >
          <SegmentedControl<Mode>
            aria-label="How many tables"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'many', label: 'Many tables' },
              { value: 'one', label: 'One table' },
            ]}
          />
          {mode === 'one' ? (
            <FormField label="Table name" htmlFor="add-table-name">
              <Input
                id="add-table-name"
                value={name}
                maxLength={TABLE_NAME_MAX}
                autoFocus
                placeholder="Garden, Window 2, Counter…"
                onChange={(e) => setName(e.target.value)}
              />
            </FormField>
          ) : (
            <Box className={productChrome.cafeTablesRange}>
              <FormField label="Name starts with" htmlFor="add-table-prefix">
                <Input
                  id="add-table-prefix"
                  value={prefix}
                  maxLength={20}
                  onChange={(e) => {
                    setPrefix(e.target.value);
                    const next = nextTableNumber(existing, e.target.value);
                    setFromText(String(next));
                    setToText(String(next + Math.max(0, to - from)));
                  }}
                />
              </FormField>
              <FormField label="From" htmlFor="add-table-from">
                <Input
                  id="add-table-from"
                  inputMode="numeric"
                  value={fromText}
                  onChange={(e) => setFromText(e.target.value.replace(/\D/g, ''))}
                />
              </FormField>
              <FormField label="To" htmlFor="add-table-to">
                <Input
                  id="add-table-to"
                  inputMode="numeric"
                  value={toText}
                  onChange={(e) => setToText(e.target.value.replace(/\D/g, ''))}
                />
              </FormField>
            </Box>
          )}
          {names.length ? (
            <Text variant="caption" color="secondary" aria-live="polite">
              {`${names.length === 1 ? 'Adds' : `Adds ${names.length} tables:`} ${preview}`}
            </Text>
          ) : tooMany ? (
            <Text variant="caption" color="secondary">
              {`Up to ${MAX_TABLES_AT_ONCE} tables at a time.`}
            </Text>
          ) : null}
          {taken.length ? (
            <Alert variant="warning">{`Already a table: ${taken.join(', ')}`}</Alert>
          ) : null}
        </Box>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
        <Button loading={busy} disabled={!canAdd} onClick={() => void add()}>
          {names.length > 1 ? `Add ${names.length} tables` : 'Add table'}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
