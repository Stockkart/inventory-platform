import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@inventory-platform/session';
import type { HrSettingsResponse } from '@inventory-platform/hr/types';
import { SalaryStructureCard } from './SalaryStructureCard';

const api = vi.hoisted(() => ({ updateSettings: vi.fn() }));
vi.mock('../api/settings.api', () => ({ hrSettingsApi: api }));

const BASE: HrSettingsResponse = { saved: true, revision: 3, salaryStructure: null };

function renderCard(settings: HrSettingsResponse, readOnly = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <SalaryStructureCard settings={settings} readOnly={readOnly} />
    </QueryClientProvider>,
  );
}

const SWITCH = 'Split salaries into Basic, HRA and allowances';

beforeEach(() => {
  useAuthStore.setState({ user: { shopId: 'shop-1' } } as never);
  api.updateSettings.mockImplementation(async (body) => ({ ...BASE, ...body }));
});

afterEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ user: null } as never);
});

describe('SalaryStructureCard (salary-structure S2)', () => {
  it('is off until switched on and then previews ₹20,000 split 50 % Basic', async () => {
    renderCard(BASE);
    expect(screen.getByLabelText(SWITCH)).not.toBeChecked();
    expect(screen.getByText(/payslips show the month's pay as one amount/)).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText(SWITCH));
    const split = screen.getByRole('table', { name: 'Salary split' });
    expect(within(split).getByText('Basic')).toBeInTheDocument();
    expect(within(split).getAllByText('₹10,000.00')).toHaveLength(2);
    expect(within(split).getByText('Special allowance (the rest)')).toBeInTheDocument();
  });

  it('saves Basic, HRA and a fixed allowance', async () => {
    renderCard(BASE);
    await userEvent.click(screen.getByLabelText(SWITCH));
    const basic = screen.getByLabelText("Basic (% of the month's salary)");
    await userEvent.clear(basic);
    await userEvent.type(basic, '40');
    await userEvent.clear(screen.getByLabelText('HRA (% of Basic, 0 = none)'));
    await userEvent.type(screen.getByLabelText('HRA (% of Basic, 0 = none)'), '50');
    expect(screen.getByText(/Basic is below half of the salary/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add allowance' }));
    await userEvent.type(screen.getByLabelText('Name'), 'Conveyance');
    await userEvent.type(screen.getByLabelText('Amount (₹)'), '1600');

    const split = screen.getByRole('table', { name: 'Salary split' });
    expect(within(split).getByText('₹8,000.00')).toBeInTheDocument();
    expect(within(split).getByText('₹4,000.00')).toBeInTheDocument();
    expect(within(split).getByText('₹6,400.00')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Save salary structure' }));
    expect(api.updateSettings).toHaveBeenCalledWith({
      salaryStructure: {
        enabled: true,
        basicPercent: 40,
        hraPercent: 50,
        allowances: [{ name: 'Conveyance', amount: 1600 }],
      },
      revision: 3,
    });
  });

  it('refuses a structure the server would refuse, without calling it', async () => {
    renderCard(BASE);
    await userEvent.click(screen.getByLabelText(SWITCH));
    await userEvent.click(screen.getByRole('button', { name: 'Add allowance' }));
    await userEvent.type(screen.getByLabelText('Amount (₹)'), '500');
    await userEvent.click(screen.getByRole('button', { name: 'Save salary structure' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Each allowance needs a name/);
    expect(api.updateSettings).not.toHaveBeenCalled();
  });

  it('switching off keeps the last values so switching on again starts from them', async () => {
    renderCard({
      ...BASE,
      salaryStructure: { enabled: true, basicPercent: 60, hraPercent: 0, allowances: [] },
    });
    await userEvent.click(screen.getByLabelText(SWITCH));
    await userEvent.click(screen.getByRole('button', { name: 'Save salary structure' }));
    expect(api.updateSettings).toHaveBeenCalledWith({
      salaryStructure: { enabled: false, basicPercent: 60, hraPercent: 0, allowances: [] },
      revision: 3,
    });
  });

  it('is read-only without the settings permission', () => {
    renderCard(BASE, true);
    expect(screen.getByLabelText(SWITCH)).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save salary structure' })).toBeNull();
  });
});
