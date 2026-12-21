import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  Checkbox,
  ConfirmDialog,
  EditModal,
  FormField,
  Inline,
  Input,
  Modal,
  PageHeader,
  PaginationBar,
  SegmentedControl,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableEmptyRow,
  TableHead,
  TableHeaderCell,
  TableLoadingRow,
  TableRow,
  Text,
  Textarea,
  hrChrome,
} from '@inventory-platform/ui-kit';
import { useNotify } from '@inventory-platform/session';
import {
  NOTICE_AUDIENCE_LABELS,
  NOTICE_MAX_BODY,
  NOTICE_MAX_TITLE,
  NOTICE_STATUS_LABELS,
  formatDateTimeIst,
  noticeReadText,
  type NoticeAudience,
  type NoticeRecipientResponse,
  type NoticeResponse,
} from '@inventory-platform/hr/types';
import { useHrAccess } from '../access/useHrAccess';
import {
  useNoticeQuery,
  useNoticeRecipientsQuery,
  useNoticesQuery,
  useSendNoticeMutation,
  useWithdrawNoticeMutation,
} from '../queries/hooks';
import { usePageGuide } from '@inventory-platform/routing';
import { HR_NOTICES_GUIDE_ID, HR_NOTICES_GUIDE_STEPS, HR_NOTICES_MARKS } from '../lib/pageGuides';

const AUDIENCES: { value: NoticeAudience; label: string }[] = [
  { value: 'EVERYONE', label: NOTICE_AUDIENCE_LABELS.EVERYONE },
  { value: 'CHOSEN', label: NOTICE_AUDIENCE_LABELS.CHOSEN },
];

/** "Everyone · 5 people", "Chosen · 1 person". */
function sentToText(n: NoticeResponse): string {
  const people = n.recipientCount === 1 ? '1 person' : `${n.recipientCount} people`;
  return `${NOTICE_AUDIENCE_LABELS[n.audience] ?? n.audience} · ${people}`;
}

/**
 * Notices to staff (team-app-requests-notices R3.1–R3.2, SEND_NOTICES): write one for everyone on
 * the Stockkart Team app or for chosen employees; see how many read each one and who; withdraw
 * one (it leaves the app). The owner always has the permission; other roles get it in the HR
 * role grid (Admin and Manager by default).
 */
export function NoticesPage() {
  const { can } = useHrAccess();
  const canSend = can('SEND_NOTICES');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [composing, setComposing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const list = useNoticesQuery({ page, size }, canSend);

  usePageGuide(
    canSend
      ? { id: HR_NOTICES_GUIDE_ID, ready: !list.isLoading, steps: HR_NOTICES_GUIDE_STEPS }
      : null,
  );

  if (!canSend) {
    return (
      <Stack gap="md">
        <Alert variant="info">You need permission to send notices to see this page.</Alert>
      </Stack>
    );
  }

  const rows = list.data?.items ?? [];
  const total = list.data?.totalItems ?? 0;

  return (
    <Stack gap="md">
      <PageHeader description="Tell your staff something. They read it in the Stockkart Team app." />
      <Box className={hrChrome.hrPageToolbar}>
        <Box className={hrChrome.hrPageToolbarEnd}>
          <Button
            type="button"
            variant="solid"
            onClick={() => setComposing(true)}
            data-guide={HR_NOTICES_MARKS.create}
          >
            New notice
          </Button>
        </Box>
      </Box>

      {list.error ? <Alert variant="danger">{list.error.message}</Alert> : null}

      <Card data-guide={HR_NOTICES_MARKS.list}>
        <CardBody>
          <Table aria-label="Notices">
            <TableHead>
              <TableRow>
                <TableHeaderCell>Notice</TableHeaderCell>
                <TableHeaderCell>Sent to</TableHeaderCell>
                <TableHeaderCell>Read</TableHeaderCell>
                <TableHeaderCell>Sent</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Actions</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {list.isLoading ? (
                <TableLoadingRow colSpan={6} />
              ) : rows.length === 0 ? (
                <TableEmptyRow colSpan={6} message="No notices sent yet" />
              ) : (
                rows.map((n, i) => (
                  <TableRow key={n.id}>
                    <TableCell>
                      <Stack gap="xs">
                        <Inline gap="xs" align="center">
                          <Text as="span">{n.title}</Text>
                          {n.important ? <Badge variant="warning">Important</Badge> : null}
                        </Inline>
                        <Text as="span" variant="caption" color="muted">
                          {n.body.length > 90 ? `${n.body.slice(0, 90)}…` : n.body}
                        </Text>
                      </Stack>
                    </TableCell>
                    <TableCell>{sentToText(n)}</TableCell>
                    <TableCell>{noticeReadText(n.readCount, n.recipientCount)}</TableCell>
                    <TableCell>
                      <Stack gap="xs">
                        <Text as="span">{formatDateTimeIst(n.createdAt)}</Text>
                        {n.sentByName ? (
                          <Text as="span" variant="caption" color="muted">
                            by {n.sentByName}
                          </Text>
                        ) : null}
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Badge variant={n.status === 'ACTIVE' ? 'success' : 'neutral'}>
                        {NOTICE_STATUS_LABELS[n.status] ?? n.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={`Open ${n.title}`}
                        data-guide={i === 0 ? HR_NOTICES_MARKS.details : undefined}
                        onClick={() => setOpenId(n.id)}
                      >
                        Details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardBody>
      </Card>

      <PaginationBar
        page={page}
        totalPages={Math.ceil(total / size)}
        totalItems={total}
        pageSize={size}
        // Backend caps page size at 50.
        pageSizeOptions={[20, 50]}
        onPageChange={setPage}
        onPageSizeChange={(n) => {
          setSize(n);
          setPage(0);
        }}
      />

      {composing ? <ComposeModal onClose={() => setComposing(false)} /> : null}
      <NoticeModal id={openId} onClose={() => setOpenId(null)} />
    </Stack>
  );
}

function ComposeModal({ onClose }: { onClose: () => void }) {
  const recipients = useNoticeRecipientsQuery(true);
  const send = useSendNoticeMutation();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [important, setImportant] = useState(false);
  const [audience, setAudience] = useState<NoticeAudience>('EVERYONE');
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const people = recipients.data ?? [];
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return people;
    return people.filter(
      (p) =>
        (p.name ?? '').toLowerCase().includes(q) ||
        (p.code ?? '').toLowerCase().includes(q) ||
        (p.designation ?? '').toLowerCase().includes(q),
    );
  }, [people, search]);
  const nobody = recipients.isSuccess && people.length === 0;

  const toggle = (id: string, on: boolean) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const save = () => {
    if (!title.trim()) return setError('Write a title.');
    if (!body.trim()) return setError('Write the notice.');
    if (audience === 'CHOSEN' && chosen.size === 0) return setError('Choose at least one person.');
    setError(null);
    send.mutate(
      {
        title: title.trim(),
        body: body.trim(),
        important,
        audience,
        employeeIds: audience === 'CHOSEN' ? [...chosen] : [],
      },
      {
        onSuccess: (sent) => {
          useNotify.success(
            `Notice sent to ${
              sent.recipientCount === 1 ? '1 person' : `${sent.recipientCount} people`
            }`,
          );
          onClose();
        },
        onError: (err) => setError(err.message || 'Could not send'),
      },
    );
  };

  return (
    <EditModal
      open
      title="New notice"
      onClose={onClose}
      onCancel={onClose}
      onSave={save}
      saving={send.isPending}
      error={error}
      saveLabel="Send"
    >
      <Stack gap="md">
        {nobody ? (
          <Alert variant="info">
            Nobody in your shop uses the Stockkart Team app yet. Staff need the app and a joined
            account to get notices.
          </Alert>
        ) : null}
        <FormField label="Title" id="hr-notice-title" hint={`${title.length}/${NOTICE_MAX_TITLE}`}>
          <Input
            id="hr-notice-title"
            maxLength={NOTICE_MAX_TITLE}
            value={title}
            placeholder="Shop closed on Sunday"
            onChange={(e) => setTitle(e.target.value)}
          />
        </FormField>
        <FormField label="Notice" id="hr-notice-body" hint={`${body.length}/${NOTICE_MAX_BODY}`}>
          <Textarea
            id="hr-notice-body"
            rows={5}
            maxLength={NOTICE_MAX_BODY}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </FormField>
        <Checkbox
          label="Important: shown with a mark and kept at the top until read"
          checked={important}
          onChange={(e) => setImportant(e.target.checked)}
        />
        <Stack gap="xs">
          <Text as="span" variant="label">
            Who gets it
          </Text>
          <SegmentedControl<NoticeAudience>
            aria-label="Who gets it"
            options={AUDIENCES}
            value={audience}
            onChange={setAudience}
          />
        </Stack>
        {audience === 'EVERYONE' ? (
          <Text variant="caption" color="muted">
            {recipients.isLoading
              ? 'Finding who is on the app…'
              : `Goes to ${
                  people.length === 1 ? '1 person' : `${people.length} people`
                } on the Stockkart Team app. Someone who joins later does not get it.`}
          </Text>
        ) : (
          <RecipientPicker
            people={shown}
            loading={recipients.isLoading}
            chosen={chosen}
            onToggle={toggle}
            search={search}
            onSearch={setSearch}
          />
        )}
      </Stack>
    </EditModal>
  );
}

interface RecipientPickerProps {
  people: NoticeRecipientResponse[];
  loading: boolean;
  chosen: Set<string>;
  onToggle: (id: string, on: boolean) => void;
  search: string;
  onSearch: (q: string) => void;
}

/** Find-and-tick list of the people on the app; scrolls inside its panel so it never fills the modal. */
function RecipientPicker({
  people,
  loading,
  chosen,
  onToggle,
  search,
  onSearch,
}: RecipientPickerProps) {
  return (
    <Stack gap="xs">
      <Input
        aria-label="Find a person"
        placeholder="Find by name, code or role"
        value={search}
        onChange={(e) => onSearch(e.target.value)}
      />
      <Box className={hrChrome.hrNoticePicker}>
        {loading ? (
          <Text variant="caption" color="muted">
            Loading…
          </Text>
        ) : people.length === 0 ? (
          <Text variant="caption" color="muted">
            Nobody matches
          </Text>
        ) : (
          people.map((p) => (
            <Checkbox
              key={p.employeeId}
              label={[p.name ?? 'Employee', p.code, p.designation].filter(Boolean).join(' · ')}
              checked={chosen.has(p.employeeId)}
              onChange={(e) => onToggle(p.employeeId, e.target.checked)}
            />
          ))
        )}
      </Box>
      <Text variant="caption" color="muted">
        {chosen.size === 1 ? '1 person chosen' : `${chosen.size} people chosen`}
      </Text>
    </Stack>
  );
}

function NoticeModal({ id, onClose }: { id: string | null; onClose: () => void }) {
  const notice = useNoticeQuery(id);
  const withdraw = useWithdrawNoticeMutation();
  const [confirming, setConfirming] = useState(false);
  useEffect(() => setConfirming(false), [id]);

  if (!id) return null;
  const n = notice.data;
  const recipients = n?.recipients ?? [];

  return (
    <>
      <Modal open onClose={onClose} size="md">
        <Modal.Header title={n?.title ?? 'Notice'} onClose={onClose} />
        <Modal.Body>
          {notice.error ? <Alert variant="danger">{notice.error.message}</Alert> : null}
          {n ? (
            <Stack gap="md">
              <Inline gap="xs" align="center" flexWrap>
                {n.important ? <Badge variant="warning">Important</Badge> : null}
                <Badge variant={n.status === 'ACTIVE' ? 'success' : 'neutral'}>
                  {NOTICE_STATUS_LABELS[n.status] ?? n.status}
                </Badge>
                <Text as="span" variant="caption" color="muted">
                  {formatDateTimeIst(n.createdAt)}
                  {n.sentByName ? ` · by ${n.sentByName}` : ''}
                </Text>
              </Inline>
              <Text className={hrChrome.hrNoticeBody}>{n.body}</Text>
              <Stack gap="xs">
                <Text as="span" variant="label">
                  {noticeReadText(n.readCount, n.recipientCount)}
                </Text>
                <Box className={hrChrome.hrNoticePicker}>
                  {recipients.map((r) => (
                    <Inline key={r.employeeId} gap="sm" justify="between" align="center">
                      <Text as="span" className={hrChrome.hrNoticeRecipient}>
                        {[r.name ?? 'Employee', r.code].filter(Boolean).join(' · ')}
                      </Text>
                      <Badge variant={r.read ? 'success' : 'neutral'}>
                        {r.read ? 'Read' : 'Not yet'}
                      </Badge>
                    </Inline>
                  ))}
                </Box>
              </Stack>
            </Stack>
          ) : (
            <Text variant="caption" color="muted">
              Loading…
            </Text>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          {n?.status === 'ACTIVE' ? (
            <Button variant="danger" onClick={() => setConfirming(true)}>
              Withdraw
            </Button>
          ) : null}
        </Modal.Footer>
      </Modal>
      <ConfirmDialog
        open={confirming}
        title="Withdraw this notice?"
        message="It disappears from the Stockkart Team app for everyone it was sent to."
        confirmLabel="Withdraw"
        loading={withdraw.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={() =>
          withdraw.mutate(id, {
            onSuccess: () => {
              useNotify.success('Notice withdrawn');
              setConfirming(false);
              onClose();
            },
            onError: (err) => useNotify.error(err.message || 'Could not withdraw'),
          })
        }
      />
    </>
  );
}
