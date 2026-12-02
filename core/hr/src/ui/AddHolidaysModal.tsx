import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Icon,
  IconButton,
  Inline,
  Input,
  Modal,
  Stack,
  Text,
  surfaceChrome,
} from '@inventory-platform/ui-kit';
import { Plus, Trash2 } from 'lucide-react';
import { useNotify } from '@inventory-platform/session';
import type { SaveHolidayRequest } from '@inventory-platform/hr/types';
import { useBulkCreateHolidaysMutation } from '../queries/hooks';

/** Same limits as the backend (`HolidayValidator`, `HolidayImportService.MAX_ROWS`). */
const MAX_NAME = 100;
const MAX_ROWS = 200;

interface Row {
  key: number;
  date: string;
  name: string;
  /**
   * The user typed in this row. A row the user never touched (a fresh "Add another" with only
   * its suggested date) is ignored, so an extra empty row never blocks saving.
   */
  touched?: boolean;
}

/** Rows that will be saved: touched, and not cleared back to nothing. */
function isFilled(r: Row): boolean {
  return Boolean(r.touched) && Boolean(r.date || r.name.trim());
}

export interface RowProblem {
  field: 'date' | 'name';
  message: string;
}

/** Why a row cannot be saved; null = fine. A row with both fields empty is ignored. */
export function holidayRowProblem(
  row: Pick<Row, 'date' | 'name'>,
  dateSeenBefore: boolean,
): RowProblem | null {
  const name = row.name.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date)) return { field: 'date', message: 'Pick a date' };
  const year = Number(row.date.slice(0, 4));
  if (year < 2000 || year > 2100) {
    return { field: 'date', message: 'Year must be between 2000 and 2100' };
  }
  if (dateSeenBefore) return { field: 'date', message: 'This date is already in the list' };
  if (!name) return { field: 'name', message: 'Enter a name' };
  if (name.length > MAX_NAME) return { field: 'name', message: `At most ${MAX_NAME} characters` };
  return null;
}

/** Each filled row's problem, by row key, checked in list order (the second of a date is flagged). */
export function holidayRowProblems(rows: readonly Row[]): Map<number, RowProblem> {
  const seen = new Set<string>();
  const problems = new Map<number, RowProblem>();
  for (const r of rows) {
    if (!isFilled(r)) continue;
    const problem = holidayRowProblem(r, seen.has(r.date));
    if (problem) problems.set(r.key, problem);
    if (r.date) seen.add(r.date);
  }
  return problems;
}

export interface AddHolidaysModalProps {
  open: boolean;
  /** The year the Holidays card shows; the first row starts on 1 January of it. */
  year: number;
  onClose: () => void;
  /** After a save, with the year of the first added holiday (the card jumps to it). */
  onAdded?: (year: number) => void;
}

/**
 * "Add holidays" by hand: one row per holiday (date + name), **Add another** for more, all saved
 * at once through the bulk endpoint. A date that is already a holiday is skipped, never renamed,
 * and the toast says how many were skipped. Editing one holiday stays in the Holidays card.
 */
export function AddHolidaysModal({ open, year, onClose, onAdded }: AddHolidaysModalProps) {
  const [rows, setRows] = useState<Row[]>([]);
  const [nextKey, setNextKey] = useState(1);
  const [showProblems, setShowProblems] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = useBulkCreateHolidaysMutation();

  // Start clean every time the box opens.
  useEffect(() => {
    if (!open) return;
    // The first row always counts, so pressing Add on it says what is missing.
    setRows([{ key: 0, date: `${year}-01-01`, name: '', touched: true }]);
    setNextKey(1);
    setShowProblems(false);
    setError(null);
  }, [open, year]);

  const filled = rows.filter(isFilled);
  const problems = holidayRowProblems(rows);

  const update = (key: number, patch: Partial<Row>) => {
    // The row messages stay until the next Add; the summary goes as soon as the user edits.
    setError(null);
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch, touched: true } : r)));
  };

  const addRow = () => {
    // The next row starts on the day after the last date, the usual way people fill a list.
    const last = rows[rows.length - 1]?.date;
    let date = '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(last ?? '')) {
      const d = new Date(`${last}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + 1);
      date = d.toISOString().slice(0, 10);
    }
    setRows((rs) => [...rs, { key: nextKey, date, name: '' }]);
    setNextKey((k) => k + 1);
  };

  const handleSave = () => {
    if (filled.length === 0) {
      setError('Add at least one holiday.');
      return;
    }
    if (problems.size > 0) {
      setShowProblems(true);
      setError('Please fix the highlighted rows.');
      return;
    }
    setError(null);
    const body: SaveHolidayRequest[] = filled.map((r) => ({ date: r.date, name: r.name.trim() }));
    save.mutate(body, {
      onSuccess: (result) => {
        const skipped = result.skipped > 0 ? `, ${result.skipped} already added` : '';
        useNotify.success(
          `${result.added} ${result.added === 1 ? 'holiday' : 'holidays'} added${skipped}`,
        );
        const firstYear = Number(body[0].date.slice(0, 4));
        if (Number.isFinite(firstYear)) onAdded?.(firstYear);
        onClose();
      },
      // Plain-English server messages (for example a finalised salary month).
      onError: (err) => setError(err.message || 'Could not add the holidays'),
    });
  };

  if (!open) return null;
  const count = filled.length;

  return (
    <Modal open onClose={save.isPending ? undefined : onClose} size="md">
      <Modal.Header title="Add holidays" onClose={save.isPending ? undefined : onClose} />
      <Modal.Body>
        <Stack gap="md">
          <Text variant="caption" color="muted">
            One holiday per row. Dates that are already holidays are skipped.
          </Text>
          {error ? <Alert variant="danger">{error}</Alert> : null}
          <Box className={surfaceChrome.scrollPanel50}>
            <Stack gap="sm" role="list" aria-label="Holidays to add">
              <Inline gap="sm" aria-hidden>
                <Box className={surfaceChrome.minW11_25}>
                  <Text variant="label" as="span">
                    Date
                  </Text>
                </Box>
                <Box flex="1">
                  <Text variant="label" as="span">
                    Holiday name
                  </Text>
                </Box>
              </Inline>
              {rows.map((r, i) => {
                const problem = showProblems ? problems.get(r.key) : undefined;
                return (
                  <Stack key={r.key} gap="xs" role="listitem">
                    <Inline gap="sm" align="center">
                      <Box className={surfaceChrome.minW11_25}>
                        <Input
                          type="date"
                          aria-label={`Date ${i + 1}`}
                          value={r.date}
                          hasError={problem?.field === 'date'}
                          disabled={save.isPending}
                          onChange={(e) => update(r.key, { date: e.target.value })}
                        />
                      </Box>
                      <Box flex="1">
                        <Input
                          aria-label={`Holiday name ${i + 1}`}
                          value={r.name}
                          maxLength={MAX_NAME}
                          placeholder={i === 0 ? 'For example Independence Day' : undefined}
                          hasError={problem?.field === 'name'}
                          disabled={save.isPending}
                          onChange={(e) => update(r.key, { name: e.target.value })}
                        />
                      </Box>
                      <IconButton
                        label={`Remove row ${i + 1}`}
                        size="sm"
                        disabled={rows.length === 1 || save.isPending}
                        onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                      >
                        <Icon icon={Trash2} size="sm" />
                      </IconButton>
                    </Inline>
                    {problem ? (
                      <Text variant="caption" color="danger">
                        {problem.message}
                      </Text>
                    ) : null}
                  </Stack>
                );
              })}
            </Stack>
          </Box>
          <Inline>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={addRow}
              disabled={rows.length >= MAX_ROWS || save.isPending}
            >
              <Icon icon={Plus} size="sm" /> Add another
            </Button>
          </Inline>
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Inline gap="sm" justify="end">
          <Button type="button" variant="ghost" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="button" variant="solid" loading={save.isPending} onClick={handleSave}>
            {count > 1 ? `Add ${count} holidays` : 'Add holiday'}
          </Button>
        </Inline>
      </Modal.Footer>
    </Modal>
  );
}
