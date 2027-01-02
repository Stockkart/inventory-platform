import { useEffect, useRef, useState } from 'react';
import { Bell, BellOff, Smartphone } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { DINE_IN_PATH } from '@inventory-platform/product';
import { useNotify } from '@inventory-platform/session';
import {
  Alert,
  Box,
  Button,
  CenteredLoader,
  EmptyState,
  FormField,
  Icon,
  IconButton,
  Input,
  Modal,
  Stack,
  Text,
  cn,
  productChrome,
} from '@inventory-platform/ui-kit';
import {
  BOARD_FILTERS,
  FROM_BOARD,
  boardTotals,
  boardView,
  guestTarget,
  isPhoneGuest,
  readBoardFilter,
  readBoardSection,
  shopQrGuestTable,
  toCollectText,
  urgentGuest,
  waitingOrders,
  type BoardFilter,
  type BoardSection,
} from '../lib/tableBoardView';
import { cafeTableKeys, cafeTableOrderKeys } from '../queries/keys';
import {
  useCafeQrSettingsQuery,
  useCreateCafeTableMutation,
  useTableBoardQuery,
} from '../queries/tables';
import type { BoardSession, BoardTable } from '../types/tables';
import type { TableOrderActions } from './boardActions';
import { BoardKey } from './BoardKey';
import { OrderPanel } from './OrderPanel';
import { PhoneOrderBlock } from './PhoneOrderBlock';
import { PaySheet } from './PaySheet';
import { STRIPE, TableCard } from './TableCard';

const tileId = (tableId: string) => `cafe-table-${tableId}`;

/**
 * The Dine In grid: every table, free or taken, narrowed by state and to phone guests
 * (cafe-dine-in-ux H4). A tap opens the table's order panel over the grid on that guest (H1).
 */
interface TableBoardProps extends TableOrderActions {
  /** The colour key above the grid (F7); the page remembers it and offers it back in Board options. */
  keyShown?: boolean;
  onHideKey?: () => void;
  /** The beep for a new phone order (H6), remembered on the device. */
  soundOn?: boolean;
  onSoundChange?: (on: boolean) => void;
}

export function TableBoard({
  keyShown = false,
  onHideKey,
  soundOn = false,
  onSoundChange,
  ...actions
}: TableBoardProps) {
  const navigate = useNavigate();
  const notify = useNotify;
  const queryClient = useQueryClient();
  const board = useTableBoardQuery();
  // The open table and the board's filters ride in the address (cafe-dine-in-ux E4, H4).
  const [params, setParams] = useSearchParams();
  const orderTableId = params.get('tableId');
  const orderBillId = params.get('purchaseId');
  const orderGuestId = params.get('guest');
  const filter = readBoardFilter(params.get('show'));
  const phoneOnly = params.get('phone') === '1';
  const where = readBoardSection(params.get('where'));
  // Held here, not on the card: a paid table's card is gone before its bill has printed.
  const [paying, setPaying] = useState<{ table: BoardTable; session: BoardSession } | null>(null);

  const allTables = board.data?.tables ?? [];
  // The Shop QR is not a table: its guests wait in their own row (cafe Shop QR).
  const shopQr = allTables.find((t) => t.shopQr) ?? null;
  const tables = allTables.filter((t) => !t.shopQr);
  const noTable = shopQr?.sessions ?? [];
  const multiple = board.data?.multipleCustomers ?? true;
  // "When do guests pay? Before cooking" (Tables & QR): the cashier takes the money first too.
  const timing = useCafeQrSettingsQuery().data?.paymentTiming;
  const payFirst = timing === 'PAY_FIRST';
  // "Any time": Pay sits beside KOT, so the money can come first or last.
  const payAny = timing === 'PAY_ANY';
  // Minutes are counted on the server's clock: a till with a wrong time zone must not add hours.
  const now = board.data?.serverTime ? Date.parse(board.data.serverTime) : board.dataUpdatedAt;
  const totals = boardTotals(allTables);
  const phoneOrders = [...actions.orders, ...actions.cooking, ...actions.delivered];
  const waitingOf = (s: BoardSession) => waitingOrders(actions.orders, s.groupId);
  const viewOptions = {
    filter,
    phoneOnly,
    isPhone: (s: BoardSession) => isPhoneGuest(s, phoneOrders),
    waitingOf,
  };
  const tableView = boardView(tables, viewOptions);
  // Each Shop QR guest is filtered like a table of one (cafe Shop QR).
  const guestView = boardView(
    shopQr ? noTable.map((s) => shopQrGuestTable(shopQr, s)) : [],
    viewOptions,
  );
  const showTables = where !== 'noTable';
  const showNoTable = where !== 'tables';
  const shown = showTables ? tableView.shown : [];
  const shownNoTable = showNoTable ? guestView.shown : [];
  const counts = { ...tableView.counts };
  (Object.keys(counts) as BoardFilter[]).forEach((f) => {
    counts[f] = (showTables ? tableView.counts[f] : 0) + (showNoTable ? guestView.counts[f] : 0);
  });
  // The section pills count what the state filter leaves (the page's other choices stand).
  const sectionCounts = { noTable: guestView.shown.length, tables: tableView.shown.length };
  const toCollect = toCollectText(totals.toCollect);

  /** The board's own choices, kept in the address without a new history entry. */
  const choose = (next: { show?: BoardFilter; phone?: boolean; where?: BoardSection }) => {
    const at = new URLSearchParams(params);
    const show = next.show ?? filter;
    const phone = next.phone ?? phoneOnly;
    const section = next.where ?? where;
    if (section === 'all') at.delete('where');
    else at.set('where', section);
    if (show === 'all') at.delete('show');
    else at.set('show', show);
    if (phone) at.set('phone', '1');
    else at.delete('phone');
    setParams(at, { replace: true, preventScrollReset: true });
  };

  /** Opens the order panel on the guest (H1, H7); a free table opens on a new order. */
  const openGuest = (table: BoardTable, session: BoardSession | null) => {
    const target = guestTarget(table, session, multiple, params);
    navigate(target.href, target.checkout ? undefined : { state: FROM_BOARD });
  };

  // The order panel closed (✕, Back, sent, paid): the board is read again and the focus goes
  // back to the table's card (E3, E5).
  const orderWasOpen = useRef(orderTableId);
  useEffect(() => {
    const closed = orderWasOpen.current;
    orderWasOpen.current = orderTableId;
    if (!closed || orderTableId) return;
    void queryClient.invalidateQueries({ queryKey: cafeTableKeys.board() });
    void queryClient.invalidateQueries({ queryKey: cafeTableOrderKeys.queue() });
    void queryClient.invalidateQueries({ queryKey: cafeTableOrderKeys.kitchen() });
    document.getElementById(tileId(closed))?.focus();
  }, [orderTableId, queryClient]);

  // An address naming a table the board does not have (deleted, another shop's link). A Shop QR
  // guest opens alone, under their token.
  const shopQrGuest =
    shopQr && orderTableId === shopQr.id
      ? noTable.find(
          (s) =>
            (orderGuestId && s.groupId === orderGuestId) ||
            (orderBillId && s.purchaseId === orderBillId),
        ) ?? null
      : null;
  const orderTable =
    shopQr && orderTableId === shopQr.id
      ? shopQrGuest
        ? shopQrGuestTable(shopQr, shopQrGuest)
        : { ...shopQr, sessions: [] }
      : tables.find((t) => t.id === orderTableId) ?? null;
  const unknownTable = orderTableId !== null && board.data !== undefined && !orderTable;
  useEffect(() => {
    if (!unknownTable) return;
    notify.error('That table is not on the board.');
    navigate(DINE_IN_PATH, { replace: true });
  }, [unknownTable, navigate, notify]);

  // Phone orders whose guest no longer holds a table: a rejected one that still owes the guest
  // money, a sent one whose bill did not finish. No card reaches them, so they stay in sight here
  // (the old Phone orders view listed them). A brand-new order waits for its card instead.
  const seated = new Set(allTables.flatMap((t) => t.sessions.map((s) => s.groupId)));
  const loose = board.data
    ? actions.orders.filter(
        (o) => (o.status === 'REJECTED' || o.status === 'SENT') && !seated.has(o.groupId),
      )
    : [];

  const empty = BOARD_FILTERS.find((f) => f.value === filter)?.empty ?? 'No tables here';

  return (
    <Stack gap="md">
      {/* Shop QR guests and tables: pick one part, or see both (cafe Shop QR). */}
      {shopQr && noTable.length ? (
        <Box role="group" aria-label="Show part" className={productChrome.cafeBoardFilters}>
          {(
            [
              { value: 'all', label: 'All' },
              { value: 'noTable', label: `No table yet ${sectionCounts.noTable}` },
              { value: 'tables', label: `Table orders ${sectionCounts.tables}` },
            ] as const
          ).map((s) => (
            <Button
              key={s.value}
              size="sm"
              variant={where === s.value ? 'solid' : 'outline'}
              aria-pressed={where === s.value}
              onClick={() => choose({ where: s.value })}
            >
              {s.label}
            </Button>
          ))}
        </Box>
      ) : null}
      <Box className={productChrome.cafeBoardBar}>
        <Box role="group" aria-label="Show tables" className={productChrome.cafeBoardFilters}>
          {BOARD_FILTERS.map((f) => (
            <Button
              key={f.value}
              size="sm"
              variant={filter === f.value ? 'solid' : 'outline'}
              aria-pressed={filter === f.value}
              onClick={() => choose({ show: f.value })}
            >
              {`${f.label} ${counts[f.value]}`}
            </Button>
          ))}
        </Box>
        <Box className={productChrome.cafeBoardTools}>
          {/* Narrows any filter to tables where a guest ordered from their phone (H4). */}
          <Button
            size="sm"
            variant={phoneOnly ? 'solid' : 'outline'}
            aria-pressed={phoneOnly}
            leftIcon={<Icon icon={Smartphone} size={16} strokeWidth={2} aria-hidden />}
            onClick={() => choose({ phone: !phoneOnly })}
          >
            Phone only
          </Button>
          {toCollect ? (
            <Text weight="semibold" className={productChrome.nowrap}>
              {toCollect}
            </Text>
          ) : null}
          <IconButton
            size="sm"
            label={`Sound for new phone orders: ${soundOn ? 'on' : 'off'}`}
            aria-pressed={soundOn}
            title={soundOn ? 'Sound on for new phone orders' : 'Sound off for new phone orders'}
            className={cn(productChrome.cafeBoardBell, soundOn && productChrome.cafeBoardBellOn)}
            onClick={() => onSoundChange?.(!soundOn)}
          >
            <Icon icon={soundOn ? Bell : BellOff} size="sm" aria-hidden />
          </IconButton>
        </Box>
      </Box>

      {keyShown && tables.some((t) => t.sessions.length) ? (
        <BoardKey onHide={() => onHideKey?.()} />
      ) : null}

      {board.isPending ? <CenteredLoader /> : null}
      {board.isError ? <Alert variant="danger">{board.error.message}</Alert> : null}
      {shopQr && shownNoTable.length ? (
        <Stack gap="sm" role="region" aria-label="No table yet">
          <Text as="h2" weight="semibold">
            {`No table yet · ${shownNoTable.length}`}
          </Text>
          <Box className={productChrome.cafeTableGrid}>
            {shownNoTable.map((guest) => {
              const session = guest.sessions[0];
              return (
                <TableCard
                  key={session.groupId}
                  id={tileId(`${shopQr.id}-${session.groupId}`)}
                  table={guest}
                  multiple={multiple}
                  now={now}
                  onOpen={() => openGuest(shopQr, session)}
                  onPay={() => setPaying({ table: guest, session })}
                  payFirst={payFirst}
                  payAny={payAny}
                  {...actions}
                />
              );
            })}
          </Box>
        </Stack>
      ) : null}

      {board.data && !shown.length && !shownNoTable.length ? (
        <EmptyState
          title={!tables.length ? 'No tables yet' : phoneOnly ? `${empty} · Phone only` : empty}
          description={
            tables.length ? undefined : 'Add your first table from Board options to start.'
          }
          action={
            tables.length && (filter !== 'all' || phoneOnly) ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => choose({ show: 'all', phone: false })}
              >
                Show all tables
              </Button>
            ) : undefined
          }
        />
      ) : null}

      {loose.length ? (
        <Stack gap="sm" role="region" aria-label="Phone orders not at a table">
          <Text as="h2" weight="semibold">
            Phone orders not at a table
          </Text>
          <Box className={productChrome.cafeLooseOrders}>
            {loose.map((order) => (
              <PhoneOrderBlock
                key={order.id}
                order={order}
                busy={actions.busy}
                printPending={actions.printPending(order.id)}
                onAction={actions.onAction}
                onConfirmPayment={actions.onConfirmPayment}
              />
            ))}
          </Box>
        </Stack>
      ) : null}

      {/* With guests waiting on the Shop QR, the tables get their own heading below them. */}
      {shopQr && shownNoTable.length && shown.length ? (
        <Text as="h2" weight="semibold" id="cafe-table-orders">
          {`Table orders · ${shown.length}`}
        </Text>
      ) : null}
      <Box
        className={productChrome.cafeTableGrid}
        role={shopQr && shownNoTable.length && shown.length ? 'region' : undefined}
        aria-labelledby={
          shopQr && shownNoTable.length && shown.length ? 'cafe-table-orders' : undefined
        }
      >
        {shown.map((table) =>
          table.sessions.length ? (
            <TableCard
              key={table.id}
              id={tileId(table.id)}
              table={table}
              multiple={multiple}
              // The poll's own time: a card counts minutes only while its data is fresh.
              now={now}
              onOpen={(session) => openGuest(table, session ?? urgentGuest(table, waitingOf))}
              onPay={(session) => setPaying({ table, session })}
              payFirst={payFirst}
              payAny={payAny}
              {...actions}
            />
          ) : (
            // A free table: the whole tile is the button (A3).
            <Button
              key={table.id}
              id={tileId(table.id)}
              variant="outline"
              className={cn(
                productChrome.cafeTableTile,
                table.color && productChrome.cafeTableStripe,
                table.color && STRIPE[table.color],
              )}
              aria-label={`${table.name}, Free`}
              onClick={() => openGuest(table, null)}
            >
              <Text as="span" weight="bold" className={productChrome.cafeTableTileName}>
                {table.name}
              </Text>
              <Text as="span" variant="caption" className={productChrome.cafeTableTileAdd}>
                + Order
              </Text>
            </Button>
          ),
        )}
      </Box>

      {orderTableId && !unknownTable ? (
        <OrderPanel
          tableId={orderTableId}
          purchaseId={orderBillId}
          guestId={orderGuestId}
          table={orderTable}
          tables={allTables}
          multiple={multiple}
          payFirst={payFirst}
          payAny={payAny}
          {...actions}
        />
      ) : null}

      {paying ? (
        <PaySheet
          key={paying.session.groupId}
          table={paying.table}
          session={paying.session}
          multiple={multiple}
          onClose={() => {
            setPaying(null);
            document.getElementById(tileId(paying.table.id))?.focus();
          }}
        />
      ) : null}
    </Stack>
  );
}

interface AddTableDialogProps {
  onClose: () => void;
}

/** Board options → Add table (A8); the page holds it, so it opens from any tab. */
export function AddTableDialog({ onClose }: AddTableDialogProps) {
  const notify = useNotify;
  const create = useCreateCafeTableMutation();
  const [name, setName] = useState('');
  return (
    <Modal open onClose={onClose} size="sm">
      <Modal.Header title="Add table" onClose={onClose} />
      <Modal.Body>
        <FormField
          label="Table name"
          htmlFor="add-table-name"
          required
          error={create.error?.message}
        >
          <Input
            id="add-table-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Table 1, Garden, Counter…"
            maxLength={40}
          />
        </FormField>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          loading={create.isPending}
          disabled={!name.trim()}
          onClick={() =>
            create.mutate(
              { name: name.trim() },
              {
                onSuccess: () => {
                  notify.success('Table added');
                  onClose();
                },
              },
            )
          }
        >
          Save
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
