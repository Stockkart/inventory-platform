import { act, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setEntryLayout } from '@inventory-platform/ui-kit';
import type { EmployeeResponse } from '@inventory-platform/hr/types';
import { EmployeePayslipsTab } from './EmployeePayslipsTab';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  payslipPdf: vi.fn(),
}));

vi.mock('../api/payroll.api', () => ({ payrollApi: mocks }));
vi.mock('../queries/hooks', () => ({
  useHrShopId: () => 'shop-1',
  usePayrollRunsQuery: () => ({
    isLoading: false,
    error: null,
    data: [{ id: 'run-1', period: '2026-11', status: 'FINALISED' }],
  }),
  useHrDownload: () => ({ pending: null, run: (_key: string, fn: () => Promise<void>) => fn() }),
}));

const employee = { id: 'e1', name: 'Asha', joinDate: null, exitDate: null } as EmployeeResponse;

describe('EmployeePayslipsTab Tap to share', () => {
  const share = vi.fn<() => Promise<void>>();
  beforeEach(() => {
    setEntryLayout('cards');
    mocks.get.mockResolvedValue({ lines: [{ id: 'l1', employeeId: 'e1' }] });
    mocks.payslipPdf.mockResolvedValue({
      blob: new Blob(['x'], { type: 'application/pdf' }),
      filename: 'p.pdf',
    });
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
  });
  afterEach(() => {
    setEntryLayout(null);
    share.mockReset();
    Reflect.deleteProperty(navigator, 'share');
    Reflect.deleteProperty(navigator, 'canShare');
  });

  it('shows the control when the tap expired and shares on the second tap', async () => {
    share
      .mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'NotAllowedError' }))
      .mockResolvedValueOnce();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <EmployeePayslipsTab employee={employee} />
      </QueryClientProvider>,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Download payslip/ }));
    });
    const tap = await screen.findByRole('button', { name: 'Tap to share' });
    await act(async () => {
      fireEvent.click(tap);
    });
    expect(share).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('button', { name: 'Tap to share' })).toBeNull();
  });
});
