import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useNotify } from '@inventory-platform/session';
import {
  Alert,
  Badge,
  Box,
  Button,
  CenteredLoader,
  EmptyState,
  FormField,
  Icon,
  Inline,
  Input,
  Modal,
  Stack,
  Text,
  cn,
  productChrome,
} from '@inventory-platform/ui-kit';
import { attentionText, guestName, moneyText, openFor, tileTarget } from '../lib/tableBoardView';
import { useCreateCafeTableMutation, useTableBoardQuery } from '../queries/tables';
import type { BoardTable } from '../types/tables';
import { TablePanel, type TableOrderActions } from './TablePanel';

const tileId = (tableId: string) => `cafe-table-${tableId}`;

/** The Dine In grid: every table, free or taken. A tap opens its bill, or its panel. */
export function TableBoard(actions: TableOrderActions) {
  const navigate = useNavigate();
  const board = useTableBoardQuery();
  const [takenOnly, setTakenOnly] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const tables = board.data?.tables ?? [];
  const multiple = board.data?.multipleCustomers ?? true;
  const taken = tables.filter((t) => t.sessions.length > 0);
  const shown = takenOnly ? taken : tables;
  const open = tables.find((t) => t.id === openId);

  const tap = (table: BoardTable) => {
    const target = tileTarget(table, multiple);
    if (target.kind === 'panel') setOpenId(table.id);
    else navigate(target.href);
  };
  const closePanel = (table: BoardTable) => {
    setOpenId(null);
    document.getElementById(tileId(table.id))?.focus();
  };

  return (
    <Stack gap="md">
      <Inline gap="sm" justify="between" flexWrap>
        <Inline gap="xs" role="group" aria-label="Show tables">
          <Button
            size="sm"
            variant={takenOnly ? 'outline' : 'solid'}
            aria-pressed={!takenOnly}
            onClick={() => setTakenOnly(false)}
          >
            All
          </Button>
          <Button
            size="sm"
            variant={takenOnly ? 'solid' : 'outline'}
            aria-pressed={takenOnly}
            onClick={() => setTakenOnly(true)}
          >
            {`Taken ${taken.length}`}
          </Button>
        </Inline>
        <Button
          size="sm"
          variant="outline"
          leftIcon={<Icon icon={Plus} size="sm" aria-hidden />}
          onClick={() => setAdding(true)}
        >
          Add table
        </Button>
      </Inline>

      {board.isPending ? <CenteredLoader /> : null}
      {board.isError ? <Alert variant="danger">{board.error.message}</Alert> : null}
      {board.data && !shown.length ? (
        <EmptyState
          title={tables.length ? 'No table is taken' : 'No tables yet'}
          description={tables.length ? undefined : 'Add your first table to start.'}
        />
      ) : null}

      <Box className={cn(productChrome.cafeTableLayout, open && productChrome.cafeTableLayoutOpen)}>
        {open ? (
          <TablePanel
            key={open.id}
            table={open}
            multiple={multiple}
            {...actions}
            onClose={() => closePanel(open)}
          />
        ) : null}
        <Box className={productChrome.cafeTableGrid}>
          {shown.map((table) => (
            <TableTile
              key={table.id}
              table={table}
              // The poll's own time: a tile counts minutes only while its data is fresh.
              now={board.dataUpdatedAt}
              open={table.id === openId}
              opensPanel={tileTarget(table, multiple).kind === 'panel'}
              onTap={() => tap(table)}
            />
          ))}
        </Box>
      </Box>

      {adding ? <AddTableDialog onClose={() => setAdding(false)} /> : null}
    </Stack>
  );
}

interface TableTileProps {
  table: BoardTable;
  now: number;
  open: boolean;
  opensPanel: boolean;
  onTap: () => void;
}

function TableTile({ table, now, open, opensPanel, onTap }: TableTileProps) {
  const rows = table.sessions.map((session) => ({
    id: session.groupId,
    name: guestName(session),
    time: openFor(session.openedAt, now),
    attention: attentionText(session),
    money: moneyText(session),
  }));
  const words = rows.length
    ? rows.flatMap((row) => [row.name, row.time, row.attention, row.money])
    : ['Free'];
  return (
    <Button
      id={tileId(table.id)}
      variant="outline"
      className={cn(
        productChrome.cafeTableTile,
        rows.length > 0 && productChrome.cafeTableTileTaken,
        open && productChrome.cafeTableTileOpen,
      )}
      // Without it a screen reader runs the lines together.
      aria-label={[table.name, ...words].filter(Boolean).join(', ')}
      aria-expanded={open || opensPanel ? open : undefined}
      onClick={onTap}
    >
      <Text
        as="span"
        weight="bold"
        className={cn(
          productChrome.cafeTableTileName,
          rows.length > 0 && productChrome.cafeTableTileNameTaken,
        )}
      >
        {table.name}
      </Text>
      {rows.map((row) => (
        <Box as="span" key={row.id} className={productChrome.cafeTableTileSession}>
          {row.attention ? (
            <Box as="span">
              <Badge variant="warning">{row.attention}</Badge>
            </Box>
          ) : null}
          <Text as="span" variant="label">
            {row.name}
          </Text>
          <Box as="span" className={productChrome.cafeTableTileMoney}>
            <Text as="span" variant="micro" color="secondary">
              {row.time}
            </Text>
            <Text as="span" weight="bold">
              {row.money}
            </Text>
          </Box>
        </Box>
      ))}
      {!rows.length ? (
        <Text as="span" variant="caption">
          Free
        </Text>
      ) : null}
    </Button>
  );
}

interface AddTableDialogProps {
  onClose: () => void;
}

function AddTableDialog({ onClose }: AddTableDialogProps) {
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
