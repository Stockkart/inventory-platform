import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { SignupForm } from './SignupForm';

const mocks = vi.hoisted(() => ({
  requestSignupOtp: vi.fn(),
  signup: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock('@inventory-platform/session/api', () => ({
  authApi: { requestSignupOtp: mocks.requestSignupOtp },
}));
vi.mock('@inventory-platform/session', () => ({
  useAuthStore: () => ({
    signup: mocks.signup,
    isAuthenticated: false,
    isLoading: false,
    error: null,
    clearError: vi.fn(),
  }),
}));
vi.mock('@inventory-platform/device', () => ({ getDevice: () => ({ externalSignIn: false }) }));
vi.mock('react-router', async (orig) => ({
  ...(await orig<typeof import('react-router')>()),
  useNavigate: () => mocks.navigate,
}));

const DETAILS = {
  name: 'Asha Rao',
  phone: '9876543210',
  email: 'asha@example.com',
  password: 'secret-pass',
  role: 'CASHIER',
};

function fillDetails(tickNotTrading = true) {
  fireEvent.change(screen.getByLabelText(/Full Name/), { target: { value: DETAILS.name } });
  fireEvent.change(screen.getByLabelText(/Phone/), { target: { value: DETAILS.phone } });
  fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: DETAILS.email } });
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: DETAILS.password } });
  fireEvent.change(screen.getByLabelText(/Confirm Password/), {
    target: { value: DETAILS.password },
  });
  if (tickNotTrading) fireEvent.click(screen.getByLabelText(/not a stock market or trading app/));
  fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
}

async function reachOtpStep(resp: object = { otpRequired: true, resendAfterSeconds: 60 }) {
  mocks.requestSignupOtp.mockResolvedValue(resp);
  fillDetails();
  await screen.findByLabelText(/Verification code/);
}

describe('SignupForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.signup.mockResolvedValue(undefined);
    render(
      <MemoryRouter>
        <SignupForm />
      </MemoryRouter>,
    );
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('notTradingBoxStartsUnticked', () => {
    const box = screen.getByLabelText(
      'I understand StockKart is an inventory and billing app for shops, not a stock market or trading app',
    ) as HTMLInputElement;
    expect(box.checked).toBe(false);
  });

  it('refusesSignupUntilNotTradingBoxTicked', () => {
    fillDetails(false);
    expect(
      screen.getByText('Please confirm StockKart is an inventory app, not a stock market app'),
    ).toBeTruthy();
    expect(mocks.requestSignupOtp).not.toHaveBeenCalled();
    expect(mocks.signup).not.toHaveBeenCalled();
  });

  it('submitsDetailsThenShowsOtpStep', async () => {
    await reachOtpStep();
    expect(mocks.requestSignupOtp).toHaveBeenCalledWith(DETAILS);
    expect(screen.getByText(/a\*\*\*@example\.com/)).toBeTruthy();
    expect(screen.getByText(/It can take up to a minute/)).toBeTruthy();
  });

  it('otpNotRequiredSignsUpDirectly', async () => {
    mocks.requestSignupOtp.mockResolvedValue({ otpRequired: false });
    fillDetails();
    await waitFor(() => expect(mocks.signup).toHaveBeenCalledWith(DETAILS));
    expect(mocks.signup.mock.calls[0][0]).not.toHaveProperty('otp');
    expect(mocks.navigate).toHaveBeenCalledWith('/shop-selection');
  });

  it('otpSubmitCallsSignupWithOtp', async () => {
    await reachOtpStep();
    fireEvent.change(screen.getByLabelText(/Verification code/), { target: { value: '12a3456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    await waitFor(() => expect(mocks.signup).toHaveBeenCalledWith({ ...DETAILS, otp: '123456' }));
    expect(mocks.navigate).toHaveBeenCalledWith('/shop-selection');
  });

  it('resendDisabledUntilCountdownEnds', async () => {
    vi.useFakeTimers();
    mocks.requestSignupOtp.mockResolvedValue({ otpRequired: true, resendAfterSeconds: 60 });
    fillDetails();
    await act(() => Promise.resolve());
    const resend = () => screen.getByRole('button', { name: /Resend/ }) as HTMLButtonElement;
    const tick = (n: number) => {
      for (let i = 0; i < n; i++) act(() => void vi.advanceTimersByTime(1000));
    };
    tick(59);
    expect(resend().disabled).toBe(true);
    tick(1);
    expect(resend().disabled).toBe(false);
    fireEvent.click(resend());
    await act(() => Promise.resolve());
    expect(mocks.requestSignupOtp).toHaveBeenCalledTimes(2);
    expect(resend().disabled).toBe(true);
  });

  it('changeEmailReturnsToDetails', async () => {
    await reachOtpStep();
    fireEvent.click(screen.getByRole('button', { name: 'Change email' }));
    expect((screen.getByLabelText(/^Email/) as HTMLInputElement).value).toBe(DETAILS.email);
  });

  it('serverErrorShown', async () => {
    await reachOtpStep();
    mocks.signup.mockRejectedValue(new Error('Invalid OTP'));
    fireEvent.change(screen.getByLabelText(/Verification code/), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByText('Invalid OTP')).toBeTruthy();
  });

  it('verifyDisabledUntilSixDigits', async () => {
    await reachOtpStep();
    const verify = () => screen.getByRole('button', { name: 'Verify' }) as HTMLButtonElement;
    fireEvent.change(screen.getByLabelText(/Verification code/), { target: { value: '12345' } });
    expect(verify().disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Verification code/), { target: { value: '123456' } });
    expect(verify().disabled).toBe(false);
  });

  it('doubleClickVerifySignsUpOnce', async () => {
    await reachOtpStep();
    mocks.signup.mockReturnValue(new Promise(() => undefined));
    fireEvent.change(screen.getByLabelText(/Verification code/), { target: { value: '123456' } });
    const verify = screen.getByRole('button', { name: 'Verify' });
    fireEvent.click(verify);
    fireEvent.click(verify);
    expect(mocks.signup).toHaveBeenCalledTimes(1);
  });

  it('otpFieldKeepsSixDigitsAndForwardsAttributes', async () => {
    await reachOtpStep();
    const field = screen.getByLabelText(/Verification code/) as HTMLInputElement;
    fireEvent.change(field, { target: { value: '1234567890' } });
    expect(field.value).toBe('123456');
    expect(field.getAttribute('inputmode')).toBe('numeric');
    expect(field.getAttribute('maxlength')).toBe('6');
    expect(field.getAttribute('autocomplete')).toBe('one-time-code');
  });

  it('resendSendsSameBodyAsStepOne', async () => {
    vi.useFakeTimers();
    mocks.requestSignupOtp.mockResolvedValue({ otpRequired: true, resendAfterSeconds: 2 });
    fillDetails();
    await act(() => Promise.resolve());
    for (let i = 0; i < 2; i++) act(() => void vi.advanceTimersByTime(1000));
    fireEvent.click(screen.getByRole('button', { name: /Resend/ }));
    await act(() => Promise.resolve());
    expect(mocks.requestSignupOtp).toHaveBeenCalledTimes(2);
    expect(mocks.requestSignupOtp.mock.calls[1][0]).toEqual(
      mocks.requestSignupOtp.mock.calls[0][0],
    );
  });

  it('errorClearedWhenChangingEmail', async () => {
    await reachOtpStep();
    mocks.signup.mockRejectedValue(new Error('Invalid OTP'));
    fireEvent.change(screen.getByLabelText(/Verification code/), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    await screen.findByText('Invalid OTP');
    fireEvent.click(screen.getByRole('button', { name: 'Change email' }));
    expect(screen.queryByText('Invalid OTP')).toBeNull();
  });

  it('unmountStopsCountdownTimer', async () => {
    vi.useFakeTimers();
    mocks.requestSignupOtp.mockResolvedValue({ otpRequired: true, resendAfterSeconds: 60 });
    fillDetails();
    await act(() => Promise.resolve());
    cleanup();
    expect(vi.getTimerCount()).toBe(0);
  });
});
