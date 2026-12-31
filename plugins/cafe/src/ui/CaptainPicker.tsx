import { useState } from 'react';
import { Check, Plus, Search } from 'lucide-react';
import {
  Alert,
  Box,
  Button,
  Icon,
  Input,
  Modal,
  Stack,
  Text,
  productChrome,
} from '@inventory-platform/ui-kit';
import { cafeTableOrdersApi } from '../api/cafe-table-orders.api';
import { CAPTAIN_MAX, captainInitials, captainList, type CaptainEntry } from '../lib/captains';
import { useCaptainChoicesQuery, useTableOrderAction } from '../queries/tableOrders';

export interface CaptainPickerProps {
  /** "T1", or "T1 · Rahul" on a table with more than one guest. */
  title: string;
  groupId: string;
  /** The captain now; '' for none. */
  current: string;
  /** Saved, cancelled or closed. */
  onDone: () => void;
  /** Inside the Guest sheet: the header leads back to it instead of closing. */
  onBack?: () => void;
}

const same = (a: string, b: string) =>
  a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/**
 * Who serves the table (cafe-dine-in-ux I6): the captain now with Remove, the shop's recent
 * captains as one-tap chips, then the employees; the search box also takes any other name.
 * One tap saves and closes. A Modal's header, body and footer, so the Guest sheet can show it in
 * its place.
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
  const now = current.trim();
  const pick = (name: string) => {
    if (same(name, now)) return onDone();
    save.mutate(name.trim(), { onSuccess: onDone });
  };
  const close = onBack ?? onDone;
  const searching = search.trim() !== '';

  const row = (entry: CaptainEntry) => {
    const chosen = same(entry.name, now);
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
        <Box as="span" className={productChrome.cafeCaptainAvatar} aria-hidden>
          {captainInitials(entry.name)}
        </Box>
        <Text as="span" className={productChrome.cafeCaptainName}>
          {entry.name}
        </Text>
        {chosen ? <Icon icon={Check} size="sm" aria-label="Captain now" /> : null}
      </Button>
    );
  };

  return (
    <>
      <Modal.Header title={`Pick captain · ${title}`} onClose={close} />
      <Modal.Body>
        <Stack gap="md">
          {save.isError ? <Alert variant="danger">{save.error.message}</Alert> : null}
          {now ? (
            <Box className={productChrome.cafeCaptainNow}>
              <Text as="span" color="secondary">
                Now:
              </Text>
              <Text as="span" className={productChrome.cafeCaptainName}>
                {now}
              </Text>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={save.isPending}
                onClick={() => pick('')}
              >
                Remove
              </Button>
            </Box>
          ) : null}
          <Box className={productChrome.cafeCaptainSearch}>
            <Icon icon={Search} size="sm" aria-hidden />
            <Input
              id={`captain-${groupId}`}
              aria-label="Search or type a name"
              value={search}
              maxLength={CAPTAIN_MAX}
              autoFocus
              autoComplete="off"
              placeholder="Search or type a name"
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                if (list.typed) pick(list.typed);
                else if (list.staff.length === 1) pick(list.staff[0].name);
              }}
            />
          </Box>

          {!searching && list.recent.length ? (
            <Stack gap="xs" role="group" aria-label="Recent">
              <Text variant="caption" color="secondary" className={productChrome.cafeCaptainHead}>
                Recent
              </Text>
              <Box className={productChrome.cafeCaptainChips}>
                {list.recent.map((entry) => {
                  const chosen = same(entry.name, now);
                  return (
                    <Button
                      key={entry.name}
                      type="button"
                      variant="outline"
                      size="sm"
                      className={productChrome.cafeCaptainChip}
                      aria-pressed={chosen}
                      disabled={save.isPending}
                      onClick={() => pick(entry.name)}
                    >
                      <Box as="span" className={productChrome.cafeCaptainAvatar} aria-hidden>
                        {captainInitials(entry.name)}
                      </Box>
                      {entry.name}
                      {chosen ? <Icon icon={Check} size="sm" aria-label="Captain now" /> : null}
                    </Button>
                  );
                })}
              </Box>
            </Stack>
          ) : null}

          <Stack gap="none" role="group" aria-label={searching ? 'Matches' : 'Staff'}>
            {list.staff.length ? (
              <Text variant="caption" color="secondary" className={productChrome.cafeCaptainHead}>
                {searching ? 'Matches' : 'Staff'}
              </Text>
            ) : null}
            <Box className={productChrome.cafeCaptainList}>
              {list.staff.map(row)}
              {list.typed ? (
                <Button
                  type="button"
                  variant="ghost"
                  className={productChrome.cafeCaptainRow}
                  disabled={save.isPending}
                  onClick={() => pick(list.typed ?? '')}
                >
                  <Box as="span" className={productChrome.cafeCaptainAvatar} aria-hidden>
                    <Icon icon={Plus} size="sm" />
                  </Box>
                  <Text as="span" className={productChrome.cafeCaptainName}>
                    {`Use “${list.typed}”`}
                  </Text>
                </Button>
              ) : null}
              {choices.isPending ? (
                <Text variant="caption" color="secondary">
                  Loading names…
                </Text>
              ) : !list.staff.length && !list.typed && !list.recent.length ? (
                <Text variant="caption" color="secondary">
                  Type the captain’s name.
                </Text>
              ) : null}
            </Box>
          </Stack>
        </Stack>
      </Modal.Body>
      {onBack ? (
        <Modal.Footer>
          <Button type="button" variant="outline" onClick={onBack}>
            Back
          </Button>
        </Modal.Footer>
      ) : null}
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
