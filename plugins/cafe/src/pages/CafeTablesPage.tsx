import { useState } from 'react';
import { Printer, QrCode, RefreshCw, Trash2 } from 'lucide-react';
import { useNotify } from '@inventory-platform/session';
import {
  Alert,
  Badge,
  Box,
  Button,
  CenteredLoader,
  ConfirmDialog,
  EmptyState,
  FormField,
  Icon,
  IconButton,
  Inline,
  Input,
  Modal,
  PageHeader,
  Select,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
} from '@inventory-platform/ui-kit';
import {
  useCafeQrSettingsQuery,
  useCafeTablesQuery,
  useCreateCafeTableMutation,
  useDeleteCafeTableMutation,
  useRegenerateCafeQrMutation,
  useSaveCafeQrSettingsMutation,
  useUpdateCafeTableMutation,
} from '../queries/tables';
import { printTableQrs } from '../lib/printTableQrs';
import type { CafePaymentTiming, CafeQrSettingsInput, CafeTable } from '../types/tables';

export function meta() {
  return [
    { title: 'Tables & QR - StockKart' },
    { name: 'description', content: 'Tables and QR ordering for your cafe' },
  ];
}

const TIMING_OPTIONS = [
  { value: 'PAY_LAST', label: 'Pay last: guest pays at the counter after eating' },
  { value: 'PAY_FIRST', label: 'Pay first: kitchen waits until you confirm payment' },
];

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

export function CafeTablesPage() {
  const notify = useNotify;
  const tables = useCafeTablesQuery();
  const settings = useCafeQrSettingsQuery();
  const create = useCreateCafeTableMutation();
  const update = useUpdateCafeTableMutation();
  const remove = useDeleteCafeTableMutation();
  const regenerate = useRegenerateCafeQrMutation();
  const [newName, setNewName] = useState('');
  const [renaming, setRenaming] = useState<CafeTable | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirming, setConfirming] = useState<{ kind: 'qr' | 'delete'; table: CafeTable } | null>(
    null,
  );

  const list = tables.data ?? [];

  const print = (rows: CafeTable[]) => {
    try {
      printTableQrs(rows, null);
    } catch (error) {
      notify.error(errorText(error));
    }
  };

  const run = (action: Promise<unknown>, done: string) =>
    action.then(
      () => notify.success(done),
      (error: unknown) => notify.error(errorText(error)),
    );

  return (
    <Stack gap="lg">
      <PageHeader
        title="Tables & QR"
        description="Give each table a QR code. Guests scan it, order from their phone, and you print the kitchen ticket."
      />

      {settings.data ? <QrSettingsCard saved={settings.data} /> : null}

      <Stack gap="md">
        <Inline gap="sm" align="end" flexWrap>
          <FormField label="New table name" htmlFor="new-table-name">
            <Input
              id="new-table-name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Table 1, Garden, Counter…"
              maxLength={40}
            />
          </FormField>
          <Button
            loading={create.isPending}
            disabled={!newName.trim()}
            onClick={() =>
              run(create.mutateAsync({ name: newName.trim() }), 'Table added').then(() =>
                setNewName(''),
              )
            }
          >
            Add table
          </Button>
          <Button
            variant="outline"
            leftIcon={<Icon icon={Printer} size="sm" aria-hidden />}
            disabled={!list.length}
            onClick={() => print(list)}
          >
            Print all QR codes
          </Button>
        </Inline>

        {tables.isPending ? <CenteredLoader /> : null}
        {tables.isError ? <Alert variant="danger">{errorText(tables.error)}</Alert> : null}
        {tables.isSuccess && !list.length ? (
          <EmptyState
            title="No tables yet"
            description="Add your first table above, then print its QR code."
          />
        ) : null}
        {list.length ? (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Table</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Actions</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {list.map((table) => (
                <TableRow key={table.id}>
                  <TableCell>{table.name}</TableCell>
                  <TableCell>
                    <Switch
                      label={table.active ? 'Taking orders' : 'Off'}
                      checked={table.active}
                      onChange={(e) =>
                        run(
                          update.mutateAsync({
                            tableId: table.id,
                            input: { active: e.target.checked },
                          }),
                          'Table updated',
                        )
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <Inline gap="xs">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setRenaming(table);
                          setRenameValue(table.name);
                        }}
                      >
                        Rename
                      </Button>
                      <IconButton
                        size="sm"
                        label={`Print QR for ${table.name}`}
                        onClick={() => print([table])}
                      >
                        <Icon icon={QrCode} size="sm" />
                      </IconButton>
                      <IconButton
                        size="sm"
                        label={`New QR code for ${table.name}`}
                        onClick={() => setConfirming({ kind: 'qr', table })}
                      >
                        <Icon icon={RefreshCw} size="sm" />
                      </IconButton>
                      <IconButton
                        size="sm"
                        label={`Delete ${table.name}`}
                        onClick={() => setConfirming({ kind: 'delete', table })}
                      >
                        <Icon icon={Trash2} size="sm" />
                      </IconButton>
                    </Inline>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : null}
      </Stack>

      <Modal open={renaming !== null} onClose={() => setRenaming(null)} size="sm">
        <Modal.Header title="Rename table" onClose={() => setRenaming(null)} />
        <Modal.Body>
          <FormField label="Table name" htmlFor="rename-table-name" required>
            <Input
              id="rename-table-name"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              maxLength={40}
            />
          </FormField>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline" onClick={() => setRenaming(null)}>
            Cancel
          </Button>
          <Button
            loading={update.isPending}
            disabled={!renameValue.trim()}
            onClick={() => {
              if (!renaming) return;
              void run(
                update.mutateAsync({ tableId: renaming.id, input: { name: renameValue.trim() } }),
                'Table renamed',
              ).then(() => setRenaming(null));
            }}
          >
            Save
          </Button>
        </Modal.Footer>
      </Modal>
      <ConfirmDialog
        open={confirming !== null}
        title={confirming?.kind === 'qr' ? 'Make a new QR code?' : 'Delete table?'}
        message={
          confirming?.kind === 'qr'
            ? `Make a new QR code for ${confirming.table.name}? The printed one stops working.`
            : confirming
            ? `Delete ${confirming.table.name}?`
            : ''
        }
        confirmLabel={confirming?.kind === 'qr' ? 'Make new code' : 'Delete'}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming?.kind === 'qr') {
            void run(regenerate.mutateAsync(confirming.table.id), 'New QR code ready');
          } else if (confirming) {
            void run(remove.mutateAsync(confirming.table.id), 'Table deleted');
          }
          setConfirming(null);
        }}
      />
    </Stack>
  );
}

interface QrSettingsCardProps {
  saved: CafeQrSettingsInput;
}

function QrSettingsCard({ saved }: QrSettingsCardProps) {
  const notify = useNotify;
  const save = useSaveCafeQrSettingsMutation();
  const [draft, setDraft] = useState<CafeQrSettingsInput>({
    enabled: saved.enabled,
    paymentTiming: saved.paymentTiming,
    showUpi: saved.showUpi,
    upiId: saved.upiId,
    upiQrImageUrl: saved.upiQrImageUrl,
  });
  const set = (patch: Partial<CafeQrSettingsInput>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <Box>
      <Stack gap="md">
        <Text as="h2" variant="title">
          QR ordering
        </Text>
        <Switch
          label="Guests can order from their phone"
          checked={draft.enabled}
          onChange={(e) => set({ enabled: e.target.checked })}
        />
        <FormField label="When do guests pay?" htmlFor="qr-payment-timing">
          <Select
            id="qr-payment-timing"
            value={draft.paymentTiming}
            options={TIMING_OPTIONS}
            onChange={(e) => set({ paymentTiming: e.target.value as CafePaymentTiming })}
          />
        </FormField>
        <Switch
          label="Show my UPI id or scanner on the guest's phone"
          checked={draft.showUpi}
          onChange={(e) => set({ showUpi: e.target.checked })}
        />
        {draft.showUpi ? (
          <Stack gap="sm">
            <FormField label="UPI id" htmlFor="qr-upi-id" hint="For example shopname@upi">
              <Input
                id="qr-upi-id"
                value={draft.upiId ?? ''}
                onChange={(e) => set({ upiId: e.target.value.trim() || null })}
              />
            </FormField>
            <FormField
              label="Scanner image link"
              htmlFor="qr-upi-image"
              hint="An https link to your UPI QR picture (optional)"
            >
              <Input
                id="qr-upi-image"
                value={draft.upiQrImageUrl ?? ''}
                onChange={(e) => set({ upiQrImageUrl: e.target.value.trim() || null })}
              />
            </FormField>
          </Stack>
        ) : null}
        <Text as="p" variant="caption">
          You always confirm payment yourself. Nothing reaches the kitchen until you print the
          ticket.
        </Text>
        <Inline>
          <Button
            loading={save.isPending}
            onClick={() =>
              save.mutateAsync(draft).then(
                () => notify.success('QR ordering settings saved'),
                (error: unknown) => notify.error(errorText(error)),
              )
            }
          >
            Save settings
          </Button>
          {draft.enabled ? <Badge variant="success">On</Badge> : <Badge>Off</Badge>}
        </Inline>
      </Stack>
    </Box>
  );
}
