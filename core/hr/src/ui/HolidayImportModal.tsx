import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Badge,
  Box,
  Button,
  Inline,
  Input,
  Modal,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  surfaceChrome,
  type BadgeVariant,
} from '@inventory-platform/ui-kit';
import { useNotify } from '@inventory-platform/session';
import {
  formatDate,
  type HolidayImportPreviewResponse,
  type HolidayImportRow,
} from '@inventory-platform/hr/types';
import { hrSettingsApi } from '../api/settings.api';
import { triggerBlobDownload } from '../api/download';
import { useBulkCreateHolidaysMutation } from '../queries/hooks';

/** Same limit as the backend (`HolidayImportService.MAX_FILE_BYTES`). */
const MAX_FILE_BYTES = 1024 * 1024;

const STATUS: Record<HolidayImportRow['status'], { label: string; variant: BadgeVariant }> = {
  NEW: { label: 'New', variant: 'success' },
  EXISTS: { label: 'Already added', variant: 'neutral' },
  PROBLEM: { label: 'Problem', variant: 'danger' },
};

export interface HolidayImportModalProps {
  open: boolean;
  /** The year the Holidays card shows: the template's examples are for it. */
  year: number;
  onClose: () => void;
  /** After a save, with the year of the first added holiday (the card jumps to it). */
  onAdded?: (year: number) => void;
}

/**
 * "Add from Excel" (hr-improvements R1): download the template, fill it in, upload it, check the
 * preview, then add every New row at once. Nothing is saved until **Add N holidays**; dates that
 * are already holidays are skipped, never renamed.
 */
export function HolidayImportModal({ open, year, onClose, onAdded }: HolidayImportModalProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<HolidayImportPreviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const save = useBulkCreateHolidaysMutation();

  // Start clean every time the box opens.
  useEffect(() => {
    if (!open) return;
    setFileName(null);
    setPreview(null);
    setError(null);
  }, [open]);

  const rows = preview?.rows ?? [];
  const fresh = rows.filter((r) => r.status === 'NEW' && r.date && r.name);
  const existing = rows.filter((r) => r.status === 'EXISTS').length;
  const problems = rows.filter((r) => r.status === 'PROBLEM').length;
  const busy = reading || save.isPending;

  const downloadTemplate = async () => {
    setDownloading(true);
    try {
      const file = await hrSettingsApi.downloadHolidayTemplate(year);
      triggerBlobDownload(file.blob, file.filename);
    } catch (e) {
      useNotify.error((e as Error).message || 'Could not download the template');
    } finally {
      setDownloading(false);
    }
  };

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    setPreview(null);
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setError('Choose an Excel file (.xlsx). Download the template to start.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('The file is larger than 1 MB. Keep only the Date and Name columns.');
      return;
    }
    setError(null);
    setReading(true);
    try {
      setPreview(await hrSettingsApi.previewHolidayImport(file));
    } catch (e) {
      setError((e as Error).message || 'Could not read the file');
    } finally {
      setReading(false);
      // Choosing the same file again (after fixing it) must fire onChange again.
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const handleAdd = () => {
    save.mutate(
      fresh.map((r) => ({ date: r.date as string, name: r.name as string })),
      {
        onSuccess: (result) => {
          const skipped = result.skipped > 0 ? `, ${result.skipped} already added` : '';
          useNotify.success(
            `${result.added} ${result.added === 1 ? 'holiday' : 'holidays'} added${skipped}`,
          );
          const firstYear = Number(fresh[0]?.date?.slice(0, 4));
          if (Number.isFinite(firstYear)) onAdded?.(firstYear);
          onClose();
        },
        onError: (err) => setError(err.message || 'Could not add the holidays'),
      },
    );
  };

  if (!open) return null;

  return (
    <Modal open onClose={busy ? undefined : onClose} size="lg">
      <Modal.Header title="Add holidays from Excel" onClose={busy ? undefined : onClose} />
      <Modal.Body>
        <Stack gap="md">
          <Stack as="ol" gap="xs" aria-label="Steps">
            <Text as="li">Download the template. It has three holidays of {year} as examples.</Text>
            <Text as="li">Fill in one holiday per row: the date and its name.</Text>
            <Text as="li">Upload the file and check the list before adding.</Text>
          </Stack>

          <Inline gap="sm" flexWrap>
            <Button
              type="button"
              variant="outline"
              loading={downloading}
              onClick={() => void downloadTemplate()}
            >
              Download template
            </Button>
            <Button
              type="button"
              variant="outline"
              loading={reading}
              disabled={save.isPending}
              onClick={() => fileInput.current?.click()}
            >
              {fileName ? 'Choose another file' : 'Upload file'}
            </Button>
            <Input
              ref={fileInput}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className={surfaceChrome.hiddenInput}
              aria-label="Holiday file"
              onChange={(e) => void readFile(e.target.files?.[0])}
            />
            {fileName ? (
              <Text as="span" variant="caption" color="muted">
                {fileName}
              </Text>
            ) : null}
          </Inline>

          {error ? <Alert variant="danger">{error}</Alert> : null}

          {preview ? (
            rows.length === 0 ? (
              <Alert variant="warning">
                The file has no holidays. Put the date in column A and the name in column B.
              </Alert>
            ) : (
              <Stack gap="sm">
                <Text aria-live="polite">
                  {fresh.length} new
                  {existing > 0 ? ` · ${existing} already added (skipped)` : ''}
                  {problems > 0 ? ` · ${problems} with a problem (skipped)` : ''}
                </Text>
                <Box className={surfaceChrome.scrollPanel50}>
                  <Table aria-label="Holidays in the file">
                    <TableHead>
                      <TableRow>
                        <TableHeaderCell>Row</TableHeaderCell>
                        <TableHeaderCell>Date</TableHeaderCell>
                        <TableHeaderCell>Holiday</TableHeaderCell>
                        <TableHeaderCell>Status</TableHeaderCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rows.map((r) => (
                        <TableRow key={r.row}>
                          <TableCell>{r.row}</TableCell>
                          <TableCell>{r.date ? formatDate(r.date) : '—'}</TableCell>
                          <TableCell>{r.name || '—'}</TableCell>
                          <TableCell>
                            <Stack gap="xs" align="start">
                              <Badge variant={STATUS[r.status].variant}>
                                {STATUS[r.status].label}
                              </Badge>
                              {r.problem ? (
                                <Text as="span" variant="caption" color="muted">
                                  {r.problem}
                                </Text>
                              ) : null}
                            </Stack>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              </Stack>
            )
          ) : null}
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Inline gap="sm" justify="end">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="solid"
            loading={save.isPending}
            disabled={fresh.length === 0 || reading}
            onClick={handleAdd}
          >
            {fresh.length > 0
              ? `Add ${fresh.length} ${fresh.length === 1 ? 'holiday' : 'holidays'}`
              : 'Add holidays'}
          </Button>
        </Inline>
      </Modal.Footer>
    </Modal>
  );
}
