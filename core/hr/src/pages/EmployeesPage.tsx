import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  Checkbox,
  ChoiceList,
  EditModal,
  FilterDropdown,
  FilterStrip,
  Inline,
  PageHeader,
  PaginationBar,
  SearchInput,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableEmptyRow,
  TableHead,
  TableHeaderCell,
  TableLoadingRow,
  TableRow,
  Tabs,
  Text,
  VisuallyHidden,
  surfaceChrome,
  LinkButton,
} from '@inventory-platform/ui-kit';
import { useAuthStore, useNotify } from '@inventory-platform/session';
import {
  EMPLOYEE_STATUS_LABELS,
  MAX_SHIFT_CHANGE_EMPLOYEES,
  newEmployeeForm,
  shiftColumnLabel,
  fillFromLogin,
  formToRequest,
  formatDate,
  unlinkedLogins,
  validateEmployeeForm,
  type EmployeeFormErrors,
  type EmployeeFormValue,
  type EmployeeListParams,
  type EmployeeStatus,
} from '@inventory-platform/hr/types';
import { useHrAccess } from '../access/useHrAccess';
import {
  useCreateEmployeeMutation,
  useEmployeeDesignationsQuery,
  useEmployeesQuery,
  useHrSettingsQuery,
  useHrSetupStatusQuery,
  useJoinRequestsQuery,
  useLinkableLoginsQuery,
  useProfileChangesQuery,
} from '../queries/hooks';
import { AssignShiftModal } from '../ui/AssignShiftModal';
import { EmployeeForm } from '../ui/EmployeeForm';
import { employeePath } from '../ui/EmployeeNameLink';
import { AppHealthBanner } from '../ui/AppHealthBanner';
import { HrGetStartedCard } from '../ui/HrGetStartedCard';
import { StaffLimitAlert, isStaffLimitError } from '../ui/StaffLimitAlert';
import { TeamLoginPicker } from '../ui/TeamLoginPicker';
import { JoinRequestsTab } from '../ui/JoinRequestsTab';
import { ProfileChangesTab, profileChangesTabLabel } from '../ui/ProfileChangesTab';
import { usePageGuide } from '@inventory-platform/routing';
import {
  HR_EMPLOYEES_GUIDE_ID,
  HR_EMPLOYEES_MARKS,
  hrEmployeesGuideSteps,
} from '../lib/pageGuides';

type StatusFilter = EmployeeStatus | 'ALL';
/** "App paired" filter (R8.12); `true` / `false` go to the server as `?paired=`. */
type PairedFilter = 'ALL' | 'true' | 'false';

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'EXITED', label: 'Exited' },
  { value: 'ALL', label: 'Everyone' },
];
const PAIRED_OPTIONS: { value: PairedFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'true', label: 'Paired' },
  { value: 'false', label: 'Not paired' },
];
const ANY_DESIGNATION = '';

/** The settings card links here with `?paired=true` (R1.9); anything else means "All". */
function pairedFilterFrom(params: URLSearchParams): PairedFilter {
  const raw = params.get('paired');
  return raw === 'true' || raw === 'false' ? raw : 'ALL';
}

/**
 * The tabs of the page; the bell links here with `?tab=join-requests` (worker-app R10.5) or
 * `?tab=profile-changes` (team-app-fixes R10.3).
 */
type PageTab = 'employees' | 'join-requests' | 'profile-changes';
const JOIN_REQUESTS_TAB: PageTab = 'join-requests';
const PROFILE_CHANGES_TAB: PageTab = 'profile-changes';

function tabFrom(params: URLSearchParams, canReview: boolean): PageTab {
  const raw = params.get('tab');
  return canReview && (raw === JOIN_REQUESTS_TAB || raw === PROFILE_CHANGES_TAB)
    ? raw
    : 'employees';
}

/** "Join requests (3)" / "Join requests" while the count is still loading (R4.1). */
export function joinRequestsTabLabel(pendingCount: number | undefined): string {
  return pendingCount == null ? 'Join requests' : `Join requests (${pendingCount})`;
}

export function EmployeesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { can, isOwner } = useHrAccess();
  const currentUserId = useAuthStore((s) => s.user?.userId ?? null);
  const canView = can('VIEW_EMPLOYEES');
  const canEdit = can('ADD_EDIT_EMPLOYEES');
  const withSalaries = can('VIEW_SALARIES');
  // Linking a login decides who sees the pay data, so it needs VIEW_SALARIES too (run B5).
  const canLink = canEdit && withSalaries;

  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('ACTIVE');
  const [designation, setDesignation] = useState(ANY_DESIGNATION);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [statusOpen, setStatusOpen] = useState(false);
  const [designationOpen, setDesignationOpen] = useState(false);
  const [pairedOpen, setPairedOpen] = useState(false);
  // Kept in the URL, not in state, so the settings-card link preselects it and the page is shareable.
  const paired = pairedFilterFrom(searchParams);
  const setPaired = (next: PairedFilter) => {
    setSearchParams(
      (prev) => {
        const out = new URLSearchParams(prev);
        if (next === 'ALL') out.delete('paired');
        else out.set('paired', next);
        return out;
      },
      { replace: true },
    );
    setPage(0);
  };

  const params: EmployeeListParams = {
    q: query || undefined,
    status: status === 'ALL' ? undefined : status,
    designation: designation || undefined,
    paired: paired === 'ALL' ? undefined : paired === 'true',
    page,
    size,
  };
  const list = useEmployeesQuery(params, canView);
  // The shifts for "Assign shift" (employee-shifts S4.2); only people who may give them ask.
  const settings = useHrSettingsQuery(canEdit);
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const [assignOpen, setAssignOpen] = useState(false);
  const listRows = list.data?.items;
  // Rows that left the page (another page, filter or search) drop out of the selection.
  useEffect(() => {
    const onPage = new Set((listRows ?? []).map((r) => r.id));
    setSelected((prev) => {
      const next = new Set([...prev].filter((id) => onPage.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [listRows]);
  const designations = useEmployeeDesignationsQuery(canView);
  const setup = useHrSetupStatusQuery(canView);

  // The tab lives in the URL so the bell can open the inbox directly and the page is shareable.
  const tab = tabFrom(searchParams, canEdit);
  const setTab = (next: string) => {
    setSearchParams(
      (prev) => {
        const out = new URLSearchParams(prev);
        if (next === JOIN_REQUESTS_TAB || next === PROFILE_CHANGES_TAB) out.set('tab', next);
        else out.delete('tab');
        return out;
      },
      { replace: true },
    );
  };
  // One cheap read for the tab count (R4.1); the tab itself reads its own pages. Only with the
  // permission: the server answers 403 to anyone else.
  const pendingPage = useJoinRequestsQuery({ status: 'PENDING', page: 0, size: 1 }, canEdit);
  // At most 100 waiting, so the list length is the count; the tab shares this read.
  const pendingChanges = useProfileChangesQuery('PENDING', canEdit);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<EmployeeFormValue>(() => newEmployeeForm());
  const [errors, setErrors] = useState<EmployeeFormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [loginId, setLoginId] = useState<string | null>(null);
  const create = useCreateEmployeeMutation();
  const logins = useLinkableLoginsQuery(createOpen && canLink);
  // "Add from your team" (run F9): logins that are not an employee yet; own login owner-only.
  const team = canLink ? unlinkedLogins(logins.data ?? [], currentUserId, isOwner) : [];

  const pickLogin = (next: string | null) => {
    const before = team.find((l) => l.userId === loginId) ?? null;
    const after = next ? team.find((l) => l.userId === next) ?? null : null;
    setForm((f) => fillFromLogin(f, before, after));
    setLoginId(next);
  };

  const openCreate = () => {
    setForm(newEmployeeForm());
    setLoginId(null);
    setErrors({});
    setSaveError(null);
    create.reset();
    setCreateOpen(true);
  };

  const handleCreate = () => {
    const found = validateEmployeeForm(form, {
      creating: true,
      withPay: withSalaries,
      withPayment: withSalaries,
    });
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setSaveError('Please fix the highlighted fields.');
      return;
    }
    setSaveError(null);
    const body = formToRequest(form, {
      creating: true,
      withSalaries,
      // Only a login still on offer is sent (a refetch may have dropped it).
      userId: team.some((l) => l.userId === loginId) ? loginId : null,
    });
    create.mutate(body, {
      onSuccess: (saved) => {
        useNotify.success(`${saved.name} added as ${saved.code}`);
        setCreateOpen(false);
      },
      onError: (err) => {
        // The form shows this one, with the way to more staff.
        if (!isStaffLimitError(err)) useNotify.error(err.message || 'Could not add the employee');
      },
    });
  };

  // Tour (spec guided-tour): the list steps open the Employees tab; closing puts back Join
  // requests if the user started there.
  const tabBeforeTour = useRef<string | null>(null);
  // The open tab as of the last render (the tour reads its steps once). Setting the same tab
  // again is a navigation, after which scroll restoration undoes the tour's scroll.
  const tabNow = useRef(tab);
  useEffect(() => {
    tabNow.current = tab;
  });
  usePageGuide(
    canView
      ? {
          id: HR_EMPLOYEES_GUIDE_ID,
          ready: !list.isLoading && !setup.isLoading,
          steps: hrEmployeesGuideSteps({
            showList: () => {
              if (tabBeforeTour.current === null) tabBeforeTour.current = tabNow.current;
              if (tabNow.current !== 'employees') setTab('employees');
            },
          }),
          onClose: () => {
            if (tabBeforeTour.current !== null && tabBeforeTour.current !== tabNow.current) {
              setTab(tabBeforeTour.current);
            }
            tabBeforeTour.current = null;
          },
        }
      : null,
  );

  if (!canView) {
    return (
      <Stack gap="md">
        <Alert variant="info">You do not have permission to see employees in this shop.</Alert>
      </Stack>
    );
  }

  const rows = list.data?.items ?? [];
  const pageMeta = list.data?.page;
  // Exited people keep their history; a shift is given to current staff only.
  const selectable = rows.filter((e) => e.status === 'ACTIVE');
  const allOnPage = selectable.length > 0 && selectable.every((e) => selected.has(e.id));
  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const chosen = rows.filter((e) => selected.has(e.id));
  const columns = canEdit ? 9 : 8;
  const noFilters = !query && status === 'ACTIVE' && !designation && paired === 'ALL';
  // Show the guide instead of an empty table while the shop has no employees at all.
  const showGuide =
    setup.data != null &&
    noFilters &&
    setup.data.employeeCount === 0 &&
    !list.isLoading &&
    rows.length === 0;

  const designationOptions = [
    { value: ANY_DESIGNATION, label: 'Any designation' },
    ...(designations.data ?? []).map((d) => ({ value: d, label: d })),
  ];

  const employeesPanel = (
    <Stack gap="md">
      <Inline gap="sm" flexWrap align="stretch" width="full" data-guide={HR_EMPLOYEES_MARKS.search}>
        <Box flex="1" className={surfaceChrome.minW280}>
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            onSearch={() => {
              setQuery(searchInput.trim());
              setPage(0);
            }}
            showSearchButton
            buttonVariant="solid"
            grow
            placeholder="Search by name, code or phone"
            aria-label="Search employees"
          />
        </Box>
      </Inline>

      <Box data-guide={HR_EMPLOYEES_MARKS.filters}>
        <FilterStrip aria-label="Employee filters">
          <FilterDropdown
            label="Status"
            value={STATUS_OPTIONS.find((o) => o.value === status)?.label}
            open={statusOpen}
            onOpenChange={setStatusOpen}
          >
            <ChoiceList
              aria-label="Status"
              options={STATUS_OPTIONS}
              value={status}
              onChange={(v) => {
                setStatus(v as StatusFilter);
                setPage(0);
                setStatusOpen(false);
              }}
            />
          </FilterDropdown>
          <FilterDropdown
            label="Designation"
            value={designation || undefined}
            open={designationOpen}
            onOpenChange={setDesignationOpen}
            onRemove={
              designation
                ? () => {
                    setDesignation(ANY_DESIGNATION);
                    setPage(0);
                  }
                : undefined
            }
          >
            <ChoiceList
              aria-label="Designation"
              options={designationOptions}
              value={designation}
              onChange={(v) => {
                setDesignation(v);
                setPage(0);
                setDesignationOpen(false);
              }}
            />
          </FilterDropdown>
          <FilterDropdown
            label="App paired"
            value={
              paired === 'ALL' ? undefined : PAIRED_OPTIONS.find((o) => o.value === paired)?.label
            }
            open={pairedOpen}
            onOpenChange={setPairedOpen}
            onRemove={paired !== 'ALL' ? () => setPaired('ALL') : undefined}
          >
            <ChoiceList
              aria-label="App paired"
              options={PAIRED_OPTIONS}
              value={paired}
              onChange={(v) => {
                setPaired(v as PairedFilter);
                setPairedOpen(false);
              }}
            />
          </FilterDropdown>
        </FilterStrip>
      </Box>

      {list.error ? <Alert variant="danger">{list.error.message}</Alert> : null}

      <Text as="span" className={surfaceChrome.pricingMeta} aria-live="polite">
        {list.isLoading
          ? 'Loading…'
          : `${pageMeta?.totalItems ?? 0} employee${pageMeta?.totalItems === 1 ? '' : 's'}`}
        {query ? ` matching “${query}”` : null}
      </Text>

      {canEdit ? (
        <Inline gap="sm" align="center" flexWrap>
          <Text variant="caption" color="secondary" aria-live="polite">
            {selected.size === 0
              ? 'Select people to give them a shift'
              : `${selected.size} selected`}
          </Text>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={selected.size === 0 || selected.size > MAX_SHIFT_CHANGE_EMPLOYEES}
            onClick={() => setAssignOpen(true)}
          >
            {selected.size === 0 ? 'Assign shift' : `Assign shift (${selected.size})`}
          </Button>
        </Inline>
      ) : null}

      <Card data-guide={HR_EMPLOYEES_MARKS.list}>
        <CardBody>
          <Table aria-label="Employees">
            <TableHead>
              <TableRow>
                {canEdit ? (
                  <TableHeaderCell>
                    <Checkbox
                      id="hr-employees-select-all"
                      label={<VisuallyHidden>Select all on this page</VisuallyHidden>}
                      checked={allOnPage}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked ? new Set(selectable.map((r) => r.id)) : new Set(),
                        )
                      }
                      disabled={selectable.length === 0}
                    />
                  </TableHeaderCell>
                ) : null}
                <TableHeaderCell>Code</TableHeaderCell>
                <TableHeaderCell>Name</TableHeaderCell>
                <TableHeaderCell>Designation</TableHeaderCell>
                <TableHeaderCell>Shift</TableHeaderCell>
                <TableHeaderCell>Phone</TableHeaderCell>
                <TableHeaderCell>Login</TableHeaderCell>
                <TableHeaderCell>App paired</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {list.isLoading ? (
                <TableLoadingRow colSpan={columns} />
              ) : rows.length === 0 ? (
                <TableEmptyRow colSpan={columns} message="No employees found" />
              ) : (
                rows.map((e) => (
                  <TableRow key={e.id}>
                    {canEdit ? (
                      <TableCell>
                        {e.status === 'ACTIVE' ? (
                          <Checkbox
                            id={`hr-employee-select-${e.id}`}
                            label={<VisuallyHidden>Select {e.name}</VisuallyHidden>}
                            checked={selected.has(e.id)}
                            onChange={(ev) => toggle(e.id, ev.target.checked)}
                          />
                        ) : null}
                      </TableCell>
                    ) : null}
                    <TableCell>{e.code}</TableCell>
                    <TableCell>
                      <LinkButton onClick={() => navigate(employeePath(e.id))}>{e.name}</LinkButton>
                    </TableCell>
                    <TableCell>{e.designation || '—'}</TableCell>
                    <TableCell>{e.hoursSource ? shiftColumnLabel(e) : '—'}</TableCell>
                    <TableCell>{e.phone || '—'}</TableCell>
                    <TableCell>{e.userId ? 'Linked' : '—'}</TableCell>
                    <TableCell>{e.appPaired == null ? '—' : e.appPaired ? 'Yes' : 'No'}</TableCell>
                    <TableCell>
                      <Badge variant={e.status === 'ACTIVE' ? 'success' : 'neutral'}>
                        {EMPLOYEE_STATUS_LABELS[e.status]}
                        {e.status === 'EXITED' && e.exitDate ? ` on ${formatDate(e.exitDate)}` : ''}
                      </Badge>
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
        totalPages={pageMeta?.totalPages ?? 0}
        totalItems={pageMeta?.totalItems ?? 0}
        pageSize={size}
        // Backend caps page size at 100.
        pageSizeOptions={[20, 50, 100]}
        onPageChange={setPage}
        onPageSizeChange={(n) => {
          setSize(n);
          setPage(0);
        }}
      />
    </Stack>
  );

  return (
    <Stack gap="md">
      <PageHeader
        description="Everyone who works in your shop, with or without a login."
        actions={
          <>
            {canEdit ? (
              <Button
                type="button"
                variant="solid"
                onClick={openCreate}
                data-guide={HR_EMPLOYEES_MARKS.add}
              >
                Add employee
              </Button>
            ) : null}
          </>
        }
      />

      <AppHealthBanner />

      {showGuide && setup.data ? (
        <Box data-guide={HR_EMPLOYEES_MARKS.getStarted}>
          <HrGetStartedCard status={setup.data} onAddEmployee={canEdit ? openCreate : undefined} />
        </Box>
      ) : null}

      {canEdit ? (
        <Box data-guide={HR_EMPLOYEES_MARKS.tabs}>
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { value: 'employees', label: 'Employees', panel: employeesPanel },
              {
                value: JOIN_REQUESTS_TAB,
                label: joinRequestsTabLabel(pendingPage.data?.pendingCount),
                panel: <JoinRequestsTab />,
              },
              {
                value: PROFILE_CHANGES_TAB,
                label: profileChangesTabLabel(pendingChanges.data?.length),
                panel: <ProfileChangesTab />,
              },
            ]}
          />
        </Box>
      ) : (
        employeesPanel
      )}

      {canEdit ? (
        <AssignShiftModal
          open={assignOpen}
          employees={chosen}
          shifts={settings.data?.shifts ?? []}
          onClose={() => setAssignOpen(false)}
          onDone={() => setSelected(new Set())}
        />
      ) : null}

      <EditModal
        open={createOpen}
        title="Add employee"
        onClose={() => setCreateOpen(false)}
        onCancel={() => setCreateOpen(false)}
        onSave={handleCreate}
        saving={create.isPending}
        error={saveError}
        saveLabel="Add"
      >
        <Stack gap="md">
          <StaffLimitAlert error={create.error} />
          {team.length > 0 ? (
            <TeamLoginPicker
              logins={team}
              value={loginId}
              onChange={pickLogin}
              disabled={create.isPending}
            />
          ) : null}
          <EmployeeForm
            value={form}
            onChange={setForm}
            errors={errors}
            creating
            withSalaries={withSalaries}
            disabled={create.isPending}
          />
        </Stack>
      </EditModal>
    </Stack>
  );
}
