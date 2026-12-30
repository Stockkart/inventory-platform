// employee-shifts S1, S4.1: the Shifts card in HR settings → Attendance.
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore, useNotify } from '@inventory-platform/session';
import type { HrSettingsResponse, ShiftDto } from '@inventory-platform/hr/types';
import { ShiftsCard, shiftDraftError } from './ShiftsCard';

const api = vi.hoisted(() => ({ updateSettings: vi.fn() }));
vi.mock('../api/settings.api', () => ({ hrSettingsApi: api }));

const MORNING: ShiftDto = {
  id: 'm',
  name: 'Morning',
  workStart: '07:00',
  workEnd: '15:00',
  breakStart: '11:00',
  breakMinutes: null,
  breakBufferMinutes: null,
  graceMinutes: 5,
  activeEmployees: 4,
};
const EVENING: ShiftDto = {
  id: 'e',
  name: 'Evening',
  workStart: '15:00',
  workEnd: '23:00',
  activeEmployees: 0,
};

const BASE: HrSettingsResponse = {
  saved: true,
  revision: 7,
  workStart: '09:00',
  workEnd: '21:00',
  graceMinutes: 15,
  breakStart: '13:00',
  breakMinutes: 30,
  shifts: [MORNING, EVENING],
};

function renderCard(settings: HrSettingsResponse, readOnly = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ShiftsCard settings={settings} readOnly={readOnly} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  useAuthStore.setState({ user: { shopId: 'shop-1' } } as never);
  api.updateSettings.mockImplementation(async (body) => ({ ...BASE, ...body }));
});

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  useAuthStore.setState({ user: null } as never);
});

describe('ShiftsCard (employee-shifts S1, S4.1)', () => {
  it('lists each shift with its hours, break, grace and people on it today', () => {
    renderCard(BASE);
    const table = screen.getByRole('table', { name: 'Shifts' });
    const morning = within(table).getByText('Morning').closest('tr') as HTMLElement;
    expect(morning).toHaveTextContent('07:00–15:00');
    // the blank length is the shop's 30 min
    expect(morning).toHaveTextContent('11:00, 30 min');
    expect(morning).toHaveTextContent('5 min');
    expect(morning).toHaveTextContent('4 people');
    const evening = within(table).getByText('Evening').closest('tr') as HTMLElement;
    // blank grace and break: the shop's
    expect(evening).toHaveTextContent('15 min');
    expect(evening).toHaveTextContent('13:00, 30 min');
    expect(evening).toHaveTextContent('0 people');
  });

  it('adds a shift with blanks left to the shop and sends every shift back', async () => {
    renderCard(BASE);
    await userEvent.click(screen.getByRole('button', { name: 'Add shift' }));
    await userEvent.type(screen.getByLabelText(/Shift name/), 'Late');
    await userEvent.type(screen.getByLabelText(/Starts at/), '10:00');
    await userEvent.type(screen.getByLabelText(/Ends at/), '18:00');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));

    expect(api.updateSettings).toHaveBeenCalledWith({
      shifts: [
        expect.objectContaining({ id: 'm', name: 'Morning', breakStart: '11:00', graceMinutes: 5 }),
        expect.objectContaining({ id: 'e', name: 'Evening' }),
        {
          id: null,
          name: 'Late',
          workStart: '10:00',
          workEnd: '18:00',
          breakStart: null,
          breakMinutes: null,
          breakBufferMinutes: null,
          graceMinutes: null,
        },
      ],
      revision: 7,
    });
  });

  it('edits a shift in place, keeping its id, and says edits apply to open days', async () => {
    renderCard(BASE);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Morning' }));
    expect(screen.getByText(/except days in a closed or finalised pay month/)).toBeInTheDocument();
    const grace = screen.getByLabelText(/Late after/);
    await userEvent.clear(grace);
    await userEvent.type(grace, '10');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    const body = api.updateSettings.mock.calls[0][0];
    expect(body.shifts.map((s: { id: string }) => s.id)).toEqual(['m', 'e']);
    expect(body.shifts[0].graceMinutes).toBe(10);
  });

  // employee-shifts D9, S6.1: an end earlier than the start is the next morning
  it('saves a night shift that ends the next morning', async () => {
    renderCard(BASE);
    await userEvent.click(screen.getByRole('button', { name: 'Add shift' }));
    expect(screen.getByText(/Earlier than the start means the next morning/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Shift name/), 'Night');
    await userEvent.type(screen.getByLabelText(/Starts at/), '22:00');
    await userEvent.type(screen.getByLabelText(/Ends at/), '06:00');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    const body = api.updateSettings.mock.calls[0][0];
    expect(body.shifts[2]).toMatchObject({ name: 'Night', workStart: '22:00', workEnd: '06:00' });
  });

  it('refuses a shift longer than 16 hours before saving', async () => {
    renderCard(BASE);
    await userEvent.click(screen.getByRole('button', { name: 'Add shift' }));
    await userEvent.type(screen.getByLabelText(/Shift name/), 'Long');
    await userEvent.type(screen.getByLabelText(/Starts at/), '20:00');
    await userEvent.type(screen.getByLabelText(/Ends at/), '14:00');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByRole('alert')).toHaveTextContent('A shift may be at most 16 hours long');
    expect(api.updateSettings).not.toHaveBeenCalled();
  });

  it('will not delete a shift people are on today, and deletes one nobody is on', async () => {
    const error = vi.spyOn(useNotify, 'error').mockImplementation(() => undefined as never);
    renderCard(BASE);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Morning' }));
    expect(error).toHaveBeenCalledWith('4 employees are on Morning. Move them first.');
    expect(api.updateSettings).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Delete Evening' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(api.updateSettings).toHaveBeenCalledWith({
      shifts: [expect.objectContaining({ id: 'm' })],
      revision: 7,
    });
  });

  it('is read-only without the settings permission', () => {
    renderCard(BASE, true);
    expect(screen.queryByRole('button', { name: 'Add shift' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit Morning' })).toBeNull();
  });
});

describe('shiftDraftError', () => {
  const draft = {
    name: 'Morning',
    workStart: '07:00',
    workEnd: '15:00',
    breakStart: '',
    breakMinutes: '',
    breakBufferMinutes: '',
    graceMinutes: '',
  };
  it('checks the name, times and ranges like the server', () => {
    expect(shiftDraftError(draft, [])).toBeNull();
    expect(shiftDraftError({ ...draft, name: ' ' }, [])).toMatch(/name/);
    expect(shiftDraftError({ ...draft, name: 'x'.repeat(31) }, [])).toMatch(/30 characters/);
    expect(shiftDraftError({ ...draft, name: 'morning' }, [MORNING])).toMatch(/already/);
    expect(shiftDraftError({ ...draft, id: 'm', name: 'morning' }, [MORNING])).toBeNull();
    expect(shiftDraftError({ ...draft, graceMinutes: '121' }, [])).toMatch(/Grace/);
    expect(shiftDraftError({ ...draft, breakMinutes: '4' }, [])).toMatch(/Break length/);
    expect(shiftDraftError({ ...draft, breakBufferMinutes: '61' }, [])).toMatch(/buffer/);
  });
});
