// Feature: hr-improvements. Holidays from Excel (R1), the mid-year leave rule (R3) and the
// Record leave dropdown showing the employee's own balance (R5).
import type { ReactNode } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@inventory-platform/session';
import { HolidayImportModal } from './HolidayImportModal';
import { LeaveTypesCard } from './LeaveTypesCard';
import { RecordLeaveModal } from './RecordLeaveModal';

const settingsApi = vi.hoisted(() => ({
  getSettings: vi.fn(),
  listLeaveTypes: vi.fn(),
  createLeaveType: vi.fn(),
  updateLeaveType: vi.fn(),
  downloadHolidayTemplate: vi.fn(),
  previewHolidayImport: vi.fn(),
  bulkCreateHolidays: vi.fn(),
}));
const leaveApi = vi.hoisted(() => ({ balances: vi.fn(), preview: vi.fn(), record: vi.fn() }));
const download = vi.hoisted(() => ({ triggerBlobDownload: vi.fn(), openOrDownloadPdf: vi.fn() }));
vi.mock('../api/settings.api', () => ({ hrSettingsApi: settingsApi }));
vi.mock('../api/leave.api', () => ({ leaveApi }));
vi.mock('../api/download', () => download);

function renderWith(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

const xlsx = (name = 'holidays.xlsx') =>
  new File(['x'], name, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

beforeEach(() => {
  useAuthStore.setState({ user: { shopId: 'shop-1' } } as never);
});

afterEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ user: null } as never);
});

describe('HolidayImportModal (R1)', () => {
  it('downloads the template for the year shown', async () => {
    const file = { blob: new Blob(['x']), filename: 'holidays-2027.xlsx' };
    settingsApi.downloadHolidayTemplate.mockResolvedValue(file);
    renderWith(<HolidayImportModal open year={2027} onClose={vi.fn()} />);

    expect(screen.getByText(/three holidays of 2027/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Download template' }));
    await waitFor(() =>
      expect(download.triggerBlobDownload).toHaveBeenCalledWith(file.blob, 'holidays-2027.xlsx'),
    );
    expect(settingsApi.downloadHolidayTemplate).toHaveBeenCalledWith(2027);
  });

  it('previews the file and adds only the new rows', async () => {
    settingsApi.previewHolidayImport.mockResolvedValue({
      rows: [
        { row: 2, date: '2026-01-26', name: 'Republic Day', status: 'NEW' },
        { row: 3, date: '2026-08-15', name: 'Independence Day', status: 'EXISTS' },
        { row: 4, date: null, name: 'Diwali', status: 'PROBLEM', problem: 'Date not readable' },
        { row: 5, date: '2026-10-02', name: 'Gandhi Jayanti', status: 'NEW' },
      ],
    });
    settingsApi.bulkCreateHolidays.mockResolvedValue({ added: 2, skipped: 0 });
    const onClose = vi.fn();
    const onAdded = vi.fn();
    renderWith(<HolidayImportModal open year={2026} onClose={onClose} onAdded={onAdded} />);

    const add = screen.getByRole('button', { name: 'Add holidays' });
    expect(add).toBeDisabled();
    await userEvent.upload(screen.getByLabelText('Holiday file'), xlsx());

    const table = await screen.findByRole('table', { name: 'Holidays in the file' });
    expect(within(table).getByText('Already added')).toBeInTheDocument();
    expect(within(table).getByText('Date not readable')).toBeInTheDocument();
    expect(screen.getByText(/2 new · 1 already added \(skipped\) · 1 with a problem/)).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Add 2 holidays' }));
    await waitFor(() =>
      expect(settingsApi.bulkCreateHolidays).toHaveBeenCalledWith([
        { date: '2026-01-26', name: 'Republic Day' },
        { date: '2026-10-02', name: 'Gandhi Jayanti' },
      ]),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onAdded).toHaveBeenCalledWith(2026);
  });

  it('refuses a file that is not .xlsx without sending it', async () => {
    renderWith(<HolidayImportModal open year={2026} onClose={vi.fn()} />);
    await userEvent.upload(screen.getByLabelText('Holiday file'), xlsx('holidays.csv'), {
      applyAccept: false,
    });
    expect(await screen.findByText(/Choose an Excel file \(\.xlsx\)/)).toBeInTheDocument();
    expect(settingsApi.previewHolidayImport).not.toHaveBeenCalled();
  });

  it("shows the server's message when the file cannot be read", async () => {
    settingsApi.previewHolidayImport.mockRejectedValue(
      new Error('This file could not be read as Excel (.xlsx)'),
    );
    renderWith(<HolidayImportModal open year={2026} onClose={vi.fn()} />);
    await userEvent.upload(screen.getByLabelText('Holiday file'), xlsx());
    expect(await screen.findByText(/could not be read as Excel/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add holidays' })).toBeDisabled();
  });
});

describe('LeaveTypesCard mid-year rule (R3)', () => {
  it('shows each rule, reads a type without one as By day, and saves a new type By month', async () => {
    settingsApi.listLeaveTypes.mockResolvedValue([
      { id: 'l1', name: 'Casual', paid: true, yearlyQuotaDays: 12, active: true },
      {
        id: 'l2',
        name: 'Sick',
        paid: true,
        yearlyQuotaDays: 6,
        active: true,
        joinRule: 'QUARTERLY',
      },
      { id: 'l3', name: 'Unpaid leave', paid: false, yearlyQuotaDays: null, active: true },
    ]);
    settingsApi.createLeaveType.mockImplementation(async (body) => ({ id: 'l4', ...body }));
    renderWith(<LeaveTypesCard readOnly={false} />);

    expect(await screen.findByText('By day')).toBeInTheDocument();
    expect(screen.getByText('By quarter')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Add leave type' }));
    await userEvent.type(screen.getByLabelText('Leave type name'), 'Festival');
    // The rule is offered only for a type with a quota.
    expect(screen.queryByRole('button', { name: 'By quarter' })).toBeNull();
    await userEvent.type(screen.getByLabelText('Days per leave year'), '4');
    expect(screen.getByText(/Joins in December: 1 of 12/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'By quarter' }));
    expect(screen.getByText(/Joins in December: 3 of 12/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() =>
      expect(settingsApi.createLeaveType).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Festival', yearlyQuotaDays: 4, joinRule: 'QUARTERLY' }),
      ),
    );
  });
});

describe('RecordLeaveModal leave type dropdown (R5)', () => {
  it("shows the employee's balance left, not the yearly quota", async () => {
    settingsApi.getSettings.mockResolvedValue({ saved: true, leaveYearStartMonth: 'JANUARY' });
    settingsApi.listLeaveTypes.mockResolvedValue([
      { id: 'l1', name: 'Casual', paid: true, yearlyQuotaDays: 12, active: true },
      { id: 'l3', name: 'Unpaid leave', paid: false, yearlyQuotaDays: null, active: true },
    ]);
    leaveApi.balances.mockResolvedValue([
      {
        employeeId: 'e1',
        code: 'EMP-001',
        name: 'Asha',
        leaveYear: '2026',
        balances: [
          {
            leaveTypeId: 'l1',
            leaveTypeName: 'Casual',
            paid: true,
            quota: 1,
            used: 0,
            available: 1,
          },
          { leaveTypeId: 'l3', leaveTypeName: 'Unpaid leave', paid: false, used: 0 },
        ],
      },
    ]);
    renderWith(
      <RecordLeaveModal
        open
        onClose={vi.fn()}
        employee={{ employeeId: 'e1', name: 'Asha' } as never}
        defaultDate="2026-12-10"
      />,
    );

    await waitFor(() => expect(leaveApi.balances).toHaveBeenCalledWith('2026', 'e1'));
    await userEvent.click(await screen.findByRole('button', { name: /Leave type/ }));
    expect(await screen.findByText('Paid · 1 day left')).toBeInTheDocument();
    expect(screen.queryByText('Paid · 12 days a year')).toBeNull();
    expect(screen.getByText('Unpaid · no limit')).toBeInTheDocument();
  });
});
