import { useState } from 'react';
import { Plus, Printer, QrCode, RefreshCw, Trash2 } from 'lucide-react';
import { useNotify } from '@inventory-platform/session';
import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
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
  Stack,
  Switch,
  Text,
  ThemeAccentPicker,
  cn,
  productChrome,
  type ThemeAccent,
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
import type {
  CafePaymentTiming,
  CafeQrSettings,
  CafeQrSettingsInput,
  CafeTable,
} from '../types/tables';

export function meta() {
  return [
    { title: 'Tables & QR - StockKart' },
    { name: 'description', content: 'Tables and QR ordering for your cafe' },
  ];
}

const TIMING_OPTIONS: { value: CafePaymentTiming; title: string; detail: string }[] = [
  { value: 'PAY_LAST', title: 'Pay last', detail: 'Guest pays at the counter after eating.' },
  {
    value: 'PAY_FIRST',
    title: 'Pay first',
    detail: 'The kitchen ticket waits until you confirm the payment.',
  },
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
  const [coloring, setColoring] = useState<{ table: CafeTable; color: ThemeAccent | null } | null>(
    null,
  );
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

      <Box className={productChrome.cafeQrLayout}>
        {settings.data ? <QrSettingsCard saved={settings.data} /> : null}

        <Card>
          <CardHeader>
            <Box className={productChrome.cafeQrCardHead}>
              <Stack gap="none">
                <Text as="h2" variant="title">
                  Tables
                </Text>
                <Text variant="caption">Each table has its own QR code.</Text>
              </Stack>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Icon icon={Printer} size="sm" aria-hidden />}
                disabled={!list.length}
                onClick={() => print(list)}
              >
                Print all QR codes
              </Button>
            </Box>
          </CardHeader>
          <CardBody>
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
                  leftIcon={<Icon icon={Plus} size="sm" aria-hidden />}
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
                <Box className={productChrome.cafeQrTableGrid}>
                  {list.map((table) => (
                    <Card
                      key={table.id}
                      role="group"
                      aria-label={table.name}
                      className={cn(
                        productChrome.cafeQrTableTile,
                        !table.active && productChrome.cafeQrTableTileOff,
                      )}
                    >
                      <Box className={productChrome.cafeQrCardHead}>
                        <Text weight="semibold">{table.name}</Text>
                      </Box>
                      <Switch
                        label="Taking orders"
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
                      <Inline gap="xs" flexWrap>
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={<Icon icon={QrCode} size="sm" aria-hidden />}
                          aria-label={`Print QR for ${table.name}`}
                          onClick={() => print([table])}
                        >
                          Print QR
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setRenaming(table);
                            setRenameValue(table.name);
                          }}
                        >
                          Rename
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Colour for ${table.name}`}
                          onClick={() => setColoring({ table, color: table.color ?? null })}
                        >
                          Colour
                        </Button>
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
                    </Card>
                  ))}
                </Box>
              ) : null}
            </Stack>
          </CardBody>
        </Card>
      </Box>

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
      <Modal open={coloring !== null} onClose={() => setColoring(null)} size="sm">
        <Modal.Header
          title={`Colour for ${coloring?.table.name ?? 'table'}`}
          onClose={() => setColoring(null)}
        />
        <Modal.Body>
          <Stack gap="md">
            <Text variant="caption">
              The table's card on Dine In uses it while guests are there.
            </Text>
            <ThemeAccentPicker
              size="lg"
              aria-label="Table colour"
              value={coloring?.color ?? null}
              onChange={(color) => setColoring((c) => c && { ...c, color })}
            />
            <Button
              variant="outline"
              size="sm"
              aria-pressed={coloring?.color === null}
              onClick={() => setColoring((c) => c && { ...c, color: null })}
            >
              Same as the app
            </Button>
          </Stack>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline" onClick={() => setColoring(null)}>
            Cancel
          </Button>
          <Button
            loading={update.isPending}
            onClick={() => {
              if (!coloring) return;
              void run(
                update.mutateAsync({
                  tableId: coloring.table.id,
                  input: { color: coloring.color ?? '' },
                }),
                'Table colour saved',
              ).then(() => setColoring(null));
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
  saved: CafeQrSettings;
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
    // Missing means allowed, the server's default.
    multipleCustomersPerTable: saved.multipleCustomersPerTable ?? true,
  });
  const set = (patch: Partial<CafeQrSettingsInput>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <Card>
      <CardHeader>
        <Box className={productChrome.cafeQrCardHead}>
          <Stack gap="none">
            <Text as="h2" variant="title">
              QR ordering
            </Text>
            <Text variant="caption">How guests order and pay from the table.</Text>
          </Stack>
          {draft.enabled ? <Badge variant="success">On</Badge> : <Badge>Off</Badge>}
        </Box>
      </CardHeader>
      <CardBody>
        <Stack gap="lg">
          <Switch
            label="Guests can order from their phone"
            checked={draft.enabled}
            onChange={(e) => set({ enabled: e.target.checked })}
          />
          <Stack gap="xs">
            <Switch
              label="Allow orders from more than one customer at the same table"
              aria-describedby="qr-multiple-hint"
              checked={draft.multipleCustomersPerTable}
              onChange={(e) => set({ multipleCustomersPerTable: e.target.checked })}
            />
            <Text id="qr-multiple-hint" variant="caption">
              Off: once a customer has the table, only they can order from its QR until the bill is
              settled, or their paid orders are delivered.
            </Text>
          </Stack>
          <Stack gap="sm">
            <Text id="qr-payment-timing" weight="semibold">
              When do guests pay?
            </Text>
            <Box
              role="radiogroup"
              aria-labelledby="qr-payment-timing"
              className={productChrome.cafeQrTimingOptions}
            >
              {TIMING_OPTIONS.map((option) => {
                const on = draft.paymentTiming === option.value;
                const pick = () => set({ paymentTiming: option.value });
                return (
                  <Card
                    key={option.value}
                    role="radio"
                    aria-checked={on}
                    tabIndex={0}
                    selected={on}
                    className={productChrome.cafeQrTimingOption}
                    onClick={pick}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        pick();
                      }
                    }}
                  >
                    <Stack gap="xs">
                      <Text weight="semibold">{option.title}</Text>
                      <Text variant="caption">{option.detail}</Text>
                    </Stack>
                  </Card>
                );
              })}
            </Box>
          </Stack>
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
          <Box className={productChrome.cafeQrNote}>
            <Text variant="caption">
              You always confirm payment yourself. Nothing reaches the kitchen until you print the
              ticket.
            </Text>
          </Box>
        </Stack>
      </CardBody>
      <CardFooter>
        <Button
          fullWidth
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
      </CardFooter>
    </Card>
  );
}
