import { useState } from 'react';
import { Check } from 'lucide-react';
import {
  Alert,
  Box,
  Button,
  FormField,
  Icon,
  Input,
  Modal,
  Stack,
  Text,
  productChrome,
} from '@inventory-platform/ui-kit';
import { cafeTableOrdersApi } from '../api/cafe-table-orders.api';
import { CAPTAIN_MAX, captainKindText, captainList, type CaptainEntry } from '../lib/captains';
import { useCaptainChoicesQuery, useTableOrderAction } from '../queries/tableOrders';

export interface CaptainPickerProps {
  /** "T1 · Rahul": whose captain this is. */
  title: string;
  groupId: string;
  /** The captain now; '' for none. */
  current: string;
  /** Saved, cancelled or closed. */
  onDone: () => void;
  /** Inside the Guest sheet: the header leads back to it instead of closing. */
  onBack?: () => void;
}

/**
 * Who serves the table (cafe-dine-in-ux I6): the shop's recent captains, then its employees and
 * logins in one searchable list; the search box also takes any other name, and No captain takes
 * the name off. A Modal's header, body and footer, so the Guest sheet can show it in its place.
 */
export function CaptainPickerPanes({
  title,
  groupId,
  current,
  onDone,
  onBack,
}: CaptainPickerProps) {
  const [search, setSearch] = useState('');
  const choices = useCaptainChoicesQuery();
  const save = useTableOrderAction((name: string) => cafeTableOrdersApi.setCaptain(groupId, name));
  const list = captainList(choices.data, search);
  const pick = (name: string) => {
    if (name.trim() === current.trim()) return onDone();
    save.mutate(name.trim(), { onSuccess: onDone });
  };
  const only = [...list.recent, ...list.everyone];
  const row = (entry: CaptainEntry) => {
    const chosen = entry.name.toLocaleLowerCase() === current.trim().toLocaleLowerCase();
    return (
      <Button
        key={entry.name}
        type="button"
        variant="ghost"
        className={productChrome.cafeCaptainRow}
        aria-pressed={chosen}
        disabled={save.isPending}
        onClick={() => pick(entry.name)}
      >
        <Text as="span" className={productChrome.cafeCaptainName}>
          {entry.name}
        </Text>
        <Text as="span" variant="caption" color="secondary">
          {captainKindText(entry.kind)}
        </Text>
        {chosen ? <Icon icon={Check} size="sm" aria-hidden /> : null}
      </Button>
    );
  };
  const close = onBack ?? onDone;

  return (
    <>
      <Modal.Header title={`Captain · ${title}`} onClose={close} />
      <Modal.Body>
        <Stack gap="sm">
          {save.isError ? <Alert variant="danger">{save.error.message}</Alert> : null}
          <FormField label="Search or type a name" htmlFor={`captain-${groupId}`}>
            <Input
              id={`captain-${groupId}`}
              value={search}
              maxLength={CAPTAIN_MAX}
              autoFocus
              autoComplete="off"
              placeholder="Ravi"
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                if (list.typed) pick(list.typed);
                else if (only.length === 1) pick(only[0].name);
              }}
            />
          </FormField>
          <Box className={productChrome.cafeCaptainList}>
            {list.typed ? (
              <Button
                type="button"
                variant="ghost"
                className={productChrome.cafeCaptainRow}
                disabled={save.isPending}
                onClick={() => pick(list.typed ?? '')}
              >
                <Text as="span" className={productChrome.cafeCaptainName}>
                  {`Use “${list.typed}”`}
                </Text>
              </Button>
            ) : null}
            {list.recent.length ? (
              <Stack gap="none" role="group" aria-label="Recent">
                <Text variant="caption" color="secondary" className={productChrome.cafeCaptainHead}>
                  Recent
                </Text>
                {list.recent.map(row)}
              </Stack>
            ) : null}
            {list.everyone.length ? (
              <Stack gap="none" role="group" aria-label="Staff">
                <Text variant="caption" color="secondary" className={productChrome.cafeCaptainHead}>
                  {list.recent.length ? 'Everyone' : 'Staff'}
                </Text>
                {list.everyone.map(row)}
              </Stack>
            ) : null}
            {choices.isPending ? (
              <Text variant="caption" color="secondary">
                Loading names…
              </Text>
            ) : !only.length && !list.typed ? (
              <Text variant="caption" color="secondary">
                {search.trim() ? 'No one by that name.' : 'Type the captain’s name.'}
              </Text>
            ) : null}
          </Box>
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        {current.trim() ? (
          <Button
            type="button"
            variant="outline"
            disabled={save.isPending}
            onClick={() => pick('')}
          >
            No captain
          </Button>
        ) : null}
        <Button type="button" variant="outline" onClick={close}>
          {onBack ? 'Back' : 'Cancel'}
        </Button>
      </Modal.Footer>
    </>
  );
}

/** The picker as its own dialog: from the card's captain line and the order panel's header (I5). */
export function CaptainPickerDialog(props: CaptainPickerProps) {
  return (
    <Modal open onClose={props.onDone} size="sm">
      <CaptainPickerPanes {...props} />
    </Modal>
  );
}
