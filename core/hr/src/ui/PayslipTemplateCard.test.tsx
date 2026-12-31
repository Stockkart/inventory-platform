import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  shopSchemaCacheKey,
  useAuthStore,
  usePlanStatusStore,
  useVerticalSchemaStore,
} from '@inventory-platform/session';
import { Text } from '@inventory-platform/ui-kit';
import {
  DEFAULT_PAYSLIP_TEMPLATE,
  type HrSettingsResponse,
  type PayslipTemplate,
} from '@inventory-platform/hr/types';
import { PAYSLIP_PREVIEW_DEBOUNCE_MS, PayslipTemplateCard } from './PayslipTemplateCard';

const api = vi.hoisted(() => ({ updateSettings: vi.fn(), previewPayslip: vi.fn() }));
vi.mock('../api/settings.api', () => ({ hrSettingsApi: api }));

const BASE: HrSettingsResponse = {
  saved: true,
  revision: 4,
  payslip: DEFAULT_PAYSLIP_TEMPLATE,
  payslipPictures: { logo: true, signature: false },
};

function renderCard(settings: HrSettingsResponse, readOnly = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <QueryClientProvider client={client}>
            <PayslipTemplateCard settings={settings} readOnly={readOnly} />
          </QueryClientProvider>
        ),
      },
      { path: '/dashboard/profile', element: <Text>Profile page</Text> },
    ],
    { initialEntries: ['/'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const lastPreview = (): PayslipTemplate =>
  api.previewPayslip.mock.calls[api.previewPayslip.mock.calls.length - 1][0];

beforeEach(() => {
  useAuthStore.setState({ user: { shopId: 'shop-1' } } as never);
  api.updateSettings.mockImplementation(async (body) => ({ ...BASE, ...body }));
  api.previewPayslip.mockResolvedValue('<html><head></head><body><p>Sample</p></body></html>');
});

afterEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ user: null } as never);
});

describe('PayslipTemplateCard (payslip-template T1–T4)', () => {
  it("starts with today's payslip and shows its preview", async () => {
    renderCard(BASE);

    expect(screen.getByRole('button', { name: 'Standard' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Grey' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Show logo')).not.toBeChecked();
    expect(screen.getByLabelText('Shop address')).toBeChecked();
    expect(screen.getByLabelText('Join date')).not.toBeChecked();
    expect(screen.getByLabelText('Title')).toHaveValue('Payslip');
    expect(await screen.findByTitle('Payslip preview')).toBeInTheDocument();
    expect(api.previewPayslip).toHaveBeenCalledTimes(1);
    expect(lastPreview()).toEqual(DEFAULT_PAYSLIP_TEMPLATE);
  });

  it('updates the preview once, after the changes stop', async () => {
    const user = userEvent.setup();
    renderCard(BASE);
    await screen.findByTitle('Payslip preview');

    await user.click(screen.getByRole('button', { name: 'Compact' }));
    await user.click(screen.getByRole('button', { name: 'Navy' }));
    await user.click(screen.getByLabelText('Day counts'));
    // still waiting: the last change is less than the pause ago
    expect(api.previewPayslip).toHaveBeenCalledTimes(1);

    await waitFor(() => expect(api.previewPayslip).toHaveBeenCalledTimes(2), {
      timeout: PAYSLIP_PREVIEW_DEBOUNCE_MS * 4,
    });
    expect(lastPreview()).toMatchObject({
      layout: 'COMPACT',
      accent: 'NAVY',
      sections: { dayCounts: false },
    });
  });

  it('saves the whole template with trimmed texts and the revision', async () => {
    const user = userEvent.setup();
    renderCard(BASE);

    await user.click(screen.getByLabelText('Show logo'));
    await user.click(screen.getByLabelText('Payment method and last 4 digits of the bank account'));
    await user.clear(screen.getByLabelText('Title'));
    await user.type(screen.getByLabelText('Title'), '  Salary slip ');
    await user.type(screen.getByLabelText('Note under the header (optional)'), ' Confidential ');
    await user.click(screen.getByRole('button', { name: 'Save payslip' }));

    expect(api.updateSettings).toHaveBeenCalledWith({
      payslip: {
        ...DEFAULT_PAYSLIP_TEMPLATE,
        showLogo: true,
        sections: { ...DEFAULT_PAYSLIP_TEMPLATE.sections, bankAccount: true },
        title: 'Salary slip',
        headerNote: 'Confidential',
        footerNote: null,
      },
      revision: 4,
    });
  });

  it('refuses a text over its limit and does not ask for its preview', async () => {
    const user = userEvent.setup();
    renderCard(BASE);
    await screen.findByTitle('Payslip preview');

    fireEvent.change(screen.getByLabelText('Footer note (optional)'), {
      target: { value: 'x'.repeat(301) },
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'The footer note can be at most 300 characters',
    );
    expect(screen.getByRole('button', { name: 'Save payslip' })).toBeDisabled();
    await new Promise((r) => setTimeout(r, PAYSLIP_PREVIEW_DEBOUNCE_MS * 2));
    expect(api.previewPayslip).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Save payslip' }));
    expect(api.updateSettings).not.toHaveBeenCalled();
  });

  it('says where to add a missing picture', async () => {
    const user = userEvent.setup();
    const router = renderCard(BASE);

    expect(screen.getByText(/The logo from your bills/)).toBeInTheDocument();
    expect(screen.getByText(/No signature yet/)).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Profile → Invoice' }));
    expect(router.state.location.pathname).toBe('/dashboard/profile');
    expect(router.state.location.search).toBe('?tab=invoice');
  });

  it('expands and closes the preview with the button and Esc', async () => {
    const user = userEvent.setup();
    renderCard(BASE);
    const expand = screen.getByRole('button', { name: 'Expand' });

    await user.click(expand);
    expect(screen.getByRole('button', { name: 'Exit full screen' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(document.body.style.overflow).toBe('hidden');

    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Expand' })).toHaveAttribute('aria-pressed', 'false');
    expect(document.body.style.overflow).toBe('');
  });

  it('is read-only without the settings permission, and asks for no preview', () => {
    renderCard(
      {
        ...BASE,
        payslip: { ...DEFAULT_PAYSLIP_TEMPLATE, layout: 'COMPACT', accent: 'GREEN' },
      },
      true,
    );

    expect(screen.getByRole('button', { name: 'Compact' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Green' })).toBeDisabled();
    expect(screen.getByLabelText('Show logo')).toBeDisabled();
    expect(screen.getByLabelText('Title')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save payslip' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Expand' })).not.toBeInTheDocument();
    expect(screen.getByText('The preview is for people who can change HR settings.')).toBeVisible();
    expect(api.previewPayslip).not.toHaveBeenCalled();
  });

  it("shows today's payslip when an older server sends no template", () => {
    renderCard({ saved: true, revision: 1 });

    expect(screen.getByLabelText('Title')).toHaveValue('Payslip');
    expect(screen.getByText(/No logo yet/)).toBeInTheDocument();
  });
});

describe('PayslipTemplateCard in an HR-only shop', () => {
  afterEach(() => {
    usePlanStatusStore.setState({ byShopId: {} });
    useVerticalSchemaStore.getState().clear();
  });

  it('knows the shop type from the schema when the plan status failed', () => {
    useVerticalSchemaStore.setState({
      shopSchemaByKey: {
        [shopSchemaCacheKey('shop-1', 'regular')]: { verticalId: 'hr' } as never,
      },
    });
    renderCard(BASE, true);

    expect(screen.getByRole('link', { name: 'Profile → Shop' })).toBeInTheDocument();
  });

  it('sends the owner to the Shop tab for the logo and signature', async () => {
    usePlanStatusStore.setState({ byShopId: { 'shop-1': { verticalId: 'hr' } as never } });
    const router = renderCard(BASE, true);

    expect(screen.queryByText(/your bills/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Profile → Shop' }));
    expect(router.state.location.search).toBe('?tab=shop');
  });
});
