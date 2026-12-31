import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { useAuthStore, useVerticalSchemaStore } from '@inventory-platform/session';
import { Text } from '@inventory-platform/ui-kit';
import OnboardingPage from './onboarding';

const api = vi.hoisted(() => ({
  listActive: vi.fn(),
  register: vi.fn(),
  checkReferralCode: vi.fn(),
  updateInvoiceSeries: vi.fn(),
}));
vi.mock('@inventory-platform/session/api', async (original) => ({
  ...(await original<object>()),
  verticalsApi: { listActive: api.listActive },
}));
vi.mock('@inventory-platform/user/shops', () => ({ shopsApi: api }));

const vertical = (verticalId: string) => ({ verticalId, version: '1.0.0', status: 'ACTIVE' });
const DL_FIELD = { key: 'dlNo', label: 'Drug licence', type: 'string', showIn: ['onboarding'] };

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  Element.prototype.scrollIntoView = vi.fn();
  useAuthStore.setState({
    user: { userId: 'u1', email: 'owner@example.com', phone: '9876543210' },
    isAuthenticated: true,
    fetchCurrentUser: vi.fn(async () => undefined),
  } as never);
  useVerticalSchemaStore.setState({
    fetchVerticalSchema: vi.fn(async () => ({ entities: { shop: { fields: [DL_FIELD] } } })),
  } as never);
  api.listActive.mockResolvedValue([vertical('medical'), vertical('hr')]);
  api.register.mockResolvedValue({ shopId: 'shop-1', status: 'ACTIVE' });
});

afterEach(() => vi.clearAllMocks());

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/onboarding', element: <OnboardingPage /> },
      { path: '/dashboard', element: <Text>Dashboard</Text> },
    ],
    { initialEntries: ['/onboarding'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const user = () => userEvent.setup();
const next = () => user().click(screen.getByRole('button', { name: /^(Continue|Complete)$/ }));
const back = () => user().click(screen.getByRole('button', { name: /Back/ }));
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const title = () => screen.getByRole('heading', { level: 1 }).textContent;

async function chooseVertical(option: string) {
  await user().click(screen.getByLabelText(/Business vertical/));
  await user().click(await screen.findByRole('option', { name: option }));
}

/** Contact, address, tax numbers: the part both kinds of shop share. */
async function fillShared() {
  await next(); // phone, prefilled
  await next(); // email, prefilled
  type(/Primary Address/, '12 Market Road');
  type(/^City/, 'Pune');
  type(/^State/, 'Maharashtra');
  type(/PIN Code/, '411001');
  await next();
}

const LOCATION = {
  primaryAddress: '12 Market Road',
  secondaryAddress: undefined,
  state: 'Maharashtra',
  city: 'Pune',
  pin: '411001',
  country: 'IND',
};

/** The request as it goes over the wire: undefined fields are left out. */
const sent = () => JSON.parse(JSON.stringify(api.register.mock.calls[0][0]));

async function startMedical() {
  renderPage();
  type(/Business Name/, 'My Shop');
  await next();
  await chooseVertical('medical');
  await next();
}

describe('onboarding', () => {
  it('registers an HR shop with no selling fields, even ones typed before switching', async () => {
    const router = renderPage();
    type(/Business Name/, 'My Shop');
    await next();
    await chooseVertical('medical');
    await next();
    await user().click(screen.getByRole('radio', { name: 'Retailer' }));
    await next();
    type(/Tagline/, 'Old tagline');
    await next();
    await fillShared();
    type(/Drug licence/, 'DL-1');
    type(/GSTIN No/, '27ABCDE1234F1Z5');
    await next();
    await next(); // referral, empty
    await user().click(screen.getByRole('radio', { name: /continue from previous app/ }));
    type(/Last invoice number/, 'SL-0152');
    for (let i = 0; i < 8; i++) await back();
    await chooseVertical('HR only');
    expect(screen.getByText('Step 2 of 7')).toBeInTheDocument();
    await next();
    expect(title()).toBe('Add a mobile number');
    await next();
    await next();
    await next(); // location kept
    expect(screen.queryByLabelText(/Drug licence/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/GSTIN No/)).toHaveValue('27ABCDE1234F1Z5');
    type(/PAN No/, 'ABCDE1234F');
    await next();
    await user().click(screen.getByRole('button', { name: 'Complete' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard'));
    expect(sent()).toEqual({
      name: 'My Shop',
      businessId: 'hr',
      verticalId: 'hr',
      location: { ...LOCATION, secondaryAddress: undefined },
      contactEmail: 'owner@example.com',
      contactPhone: '9876543210',
      gstinNo: '27ABCDE1234F1Z5',
      panNo: 'ABCDE1234F',
    });
    expect(api.updateInvoiceSeries).not.toHaveBeenCalled();
  });

  it('asks an HR shop for no tax number, and sends the referral code from the last step', async () => {
    api.checkReferralCode.mockResolvedValue({ valid: true });
    renderPage();
    type(/Business Name/, 'My Shop');
    await next();
    await chooseVertical('HR only');
    await next();
    await fillShared();
    await next();
    type(/Referral code/, 'sk-ab2cd3');
    await user().click(screen.getByRole('button', { name: 'Complete' }));

    await waitFor(() => expect(api.register).toHaveBeenCalledTimes(1));
    expect(sent().referredByCode).toBe('SK-AB2CD3');
    expect(sent()).not.toHaveProperty('gstinNo');
    expect(sent()).not.toHaveProperty('panNo');
  });

  it('keeps the steps and request of a medical shop', async () => {
    await startMedical();
    await user().click(screen.getByRole('radio', { name: 'Retailer' }));
    await next();
    await next(); // tagline, empty
    await fillShared();
    type(/Drug licence/, 'DL-1');
    await next();
    await next();
    await next(); // invoice numbering

    await waitFor(() => expect(api.register).toHaveBeenCalledTimes(1));
    expect(sent()).toEqual({
      name: 'My Shop',
      businessId: 'medical',
      verticalId: 'medical',
      location: { ...LOCATION, secondaryAddress: undefined },
      contactEmail: 'owner@example.com',
      contactPhone: '9876543210',
      shopType: 'RETAILER',
      dlNo: 'DL-1',
    });
  });

  it('keeps Back off while the code is checked and the shop is created', async () => {
    let answer: (check: { valid: boolean }) => void = () => undefined;
    api.checkReferralCode.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    api.register.mockReturnValue(new Promise(() => undefined));
    renderPage();
    type(/Business Name/, 'My Shop');
    await next();
    await chooseVertical('HR only');
    await next();
    await fillShared();
    await next();
    type(/Referral code/, 'sk-ab2cd3');
    await user().click(screen.getByRole('button', { name: 'Complete' }));
    const backButton = () => screen.getByRole('button', { name: /Back/ });
    expect(backButton()).toBeDisabled();
    answer({ valid: true });
    await waitFor(() => expect(api.register).toHaveBeenCalledTimes(1));
    expect(backButton()).toBeDisabled();
  });

  it('offers no HR option when the list has none', async () => {
    api.listActive.mockResolvedValue([vertical('medical')]);
    renderPage();
    type(/Business Name/, 'My Shop');
    await next();
    await user().click(screen.getByLabelText(/Business vertical/));
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['medical']);
  });
});
