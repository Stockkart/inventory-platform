import { useState } from 'react';
import { Plus, Printer } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useNotify } from '@inventory-platform/session';
import {
  Alert,
  Box,
  Button,
  Card,
  CenteredLoader,
  ConfirmDialog,
  DotsMenu,
  EmptyState,
  Icon,
  PageHeader,
  Text,
  cn,
  productChrome,
} from '@inventory-platform/ui-kit';
import { printTableQrs } from '../lib/printTableQrs';
import {
  useCafeQrSettingsQuery,
  useCafeTablesQuery,
  useCreateCafeTableMutation,
  useDeleteCafeTableMutation,
  useRegenerateCafeQrMutation,
  useUpdateCafeTableMutation,
} from '../queries/tables';
import type { CafeTable } from '../types/tables';
import { AddTablesDialog } from '../ui/AddTablesDialog';
import { EditTableDialog } from '../ui/EditTableDialog';
import { QrSettingsPanel } from '../ui/QrSettingsPanel';
import { ShopQrCard } from '../ui/ShopQrCard';
import { STRIPE } from '../ui/TableCard';

export function meta() {
  return [
    { title: 'Tables & QR - StockKart' },
    { name: 'description', content: 'Tables and QR ordering for your cafe' },
  ];
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

/**
 * Tables & QR (cafe menu-tables T1–T4): QR ordering as one line that opens and saves each change,
 * then the tables as small tiles, each with its QR code, one Print button and a ⋯ menu for the rest.
 */
export function CafeTablesPage() {
  const notify = useNotify;
  const tables = useCafeTablesQuery();
  const settings = useCafeQrSettingsQuery();
  const create = useCreateCafeTableMutation();
  const update = useUpdateCafeTableMutation();
  const remove = useDeleteCafeTableMutation();
  const regenerate = useRegenerateCafeQrMutation();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<CafeTable | null>(null);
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

  /** One after another, in order, so the numbers stay in order; stops at the first refusal. */
  const addTables = async (names: string[]): Promise<number> => {
    let made = 0;
    for (const name of names) {
      try {
        await create.mutateAsync({ name });
        made += 1;
      } catch (error) {
        notify.error(
          made ? `Added ${made}. ${name}: ${errorText(error)}` : `${name}: ${errorText(error)}`,
        );
        return made;
      }
    }
    notify.success(made === 1 ? `${names[0]} added` : `${made} tables added`);
    return made;
  };

  return (
    <Box className={productChrome.cafeTablesPage}>
      <PageHeader description="Each table has a QR code. Guests scan it to see the menu and order." />

      {settings.data ? <QrSettingsPanel saved={settings.data} /> : null}

      <ShopQrCard />

      <Box className={productChrome.cafeTablesBar}>
        <Text as="h2" variant="title">
          {list.length ? `Tables · ${list.length}` : 'Tables'}
        </Text>
        <Box className={productChrome.cafeTablesBarActions}>
          <Button
            variant="outline"
            leftIcon={<Icon icon={Printer} size="sm" aria-hidden />}
            disabled={!list.length}
            onClick={() => print(list)}
          >
            Print all QR
          </Button>
          <Button
            leftIcon={<Icon icon={Plus} size="sm" aria-hidden />}
            onClick={() => setAdding(true)}
          >
            Add tables
          </Button>
        </Box>
      </Box>

      {tables.isPending ? <CenteredLoader /> : null}
      {tables.isError ? <Alert variant="danger">{errorText(tables.error)}</Alert> : null}
      {tables.isSuccess && !list.length ? (
        <EmptyState
          title="No tables yet"
          description="Add your tables, then print their QR codes and put one on each table."
          action={
            <Button
              leftIcon={<Icon icon={Plus} size="sm" aria-hidden />}
              onClick={() => setAdding(true)}
            >
              Add tables
            </Button>
          }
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
                table.color && productChrome.cafeTableStripe,
                table.color && STRIPE[table.color],
                !table.active && productChrome.cafeQrTableTileOff,
              )}
            >
              <Box className={productChrome.cafeQrTileHead}>
                <Text weight="semibold" className={productChrome.cafeQrTileName}>
                  {table.name}
                </Text>
                <DotsMenu
                  label={`More for ${table.name}`}
                  items={[
                    {
                      id: 'edit',
                      label: 'Edit name and colour',
                      onSelect: () => setEditing(table),
                    },
                    {
                      id: 'orders',
                      label: table.active ? 'Stop phone orders' : 'Take phone orders',
                      onSelect: () =>
                        void run(
                          update.mutateAsync({
                            tableId: table.id,
                            input: { active: !table.active },
                          }),
                          table.active
                            ? `${table.name}: phone orders stopped`
                            : `${table.name}: taking phone orders`,
                        ),
                    },
                    {
                      id: 'qr',
                      label: 'New QR code',
                      onSelect: () => setConfirming({ kind: 'qr', table }),
                    },
                    {
                      id: 'delete',
                      label: 'Delete table',
                      onSelect: () => setConfirming({ kind: 'delete', table }),
                    },
                  ]}
                />
              </Box>
              <Box className={productChrome.cafeQrTileCode} aria-hidden>
                <QRCodeSVG value={table.orderUrl} size={96} level="M" />
              </Box>
              <Text
                variant="caption"
                className={cn(
                  productChrome.cafeQrTileState,
                  table.active ? productChrome.cafeQrTileOn : productChrome.cafeQrTileOffText,
                )}
              >
                {table.active ? 'Taking phone orders' : 'Phone orders stopped'}
              </Text>
              <Button
                size="sm"
                variant="outline"
                fullWidth
                leftIcon={<Icon icon={Printer} size="sm" aria-hidden />}
                aria-label={`Print QR for ${table.name}`}
                onClick={() => print([table])}
              >
                Print
              </Button>
            </Card>
          ))}
        </Box>
      ) : null}

      {adding ? (
        <AddTablesDialog
          existing={list.map((t) => t.name)}
          onAdd={addTables}
          onClose={() => setAdding(false)}
        />
      ) : null}
      {editing ? (
        <EditTableDialog
          table={editing}
          saving={update.isPending}
          onClose={() => setEditing(null)}
          onSave={(input) =>
            void run(update.mutateAsync({ tableId: editing.id, input }), 'Table saved').then(() =>
              setEditing(null),
            )
          }
        />
      ) : null}
      <ConfirmDialog
        open={confirming !== null}
        title={confirming?.kind === 'qr' ? 'Make a new QR code?' : 'Delete table?'}
        message={
          confirming?.kind === 'qr'
            ? `The QR code printed for ${confirming.table.name} stops working. Print the new one and replace it.`
            : confirming
            ? `Delete ${confirming.table.name}? Its QR code stops working.`
            : ''
        }
        confirmLabel={confirming?.kind === 'qr' ? 'Make new code' : 'Delete'}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming?.kind === 'qr') {
            void run(regenerate.mutateAsync(confirming.table.id), 'New QR code ready. Print it.');
          } else if (confirming) {
            void run(remove.mutateAsync(confirming.table.id), 'Table deleted');
          }
          setConfirming(null);
        }}
      />
    </Box>
  );
}
