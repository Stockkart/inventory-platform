import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router';
import { GoogleLogin, type CredentialResponse } from '@react-oauth/google';
import { useAuthStore } from '@inventory-platform/session';
import { authApi } from '@inventory-platform/session/api';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Divider,
  FormField,
  Input,
  Link as UiLink,
  LinkButton,
  PhoneInput,
  SocialAuthSlot,
  isIndianMobile,
  Text,
  cn,
  journeyChrome,
} from '@inventory-platform/ui-kit';
import { rememberReferralCode } from '../../onboarding/referral';
import { useExternalSignIn } from './useExternalSignIn';

const DEFAULT_RESEND_SECONDS = 60;
const NOT_TRADING_LABEL =
  'I understand StockKart is an inventory and billing app for shops, not a stock market or trading app';
const NOT_TRADING_ERROR = 'Please confirm StockKart is an inventory app, not a stock market app';

/** `asha@example.com` -> `a***@example.com`. */
function maskEmail(email: string) {
  const at = email.indexOf('@');
  return at < 1 ? email : `${email[0]}***${email.slice(at)}`;
}

export function SignupForm() {
  const externalSignIn = useExternalSignIn();
  const navigate = useNavigate();
  const location = useLocation();
  const { signup, isAuthenticated, isLoading, error, clearError } = useAuthStore();
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [localError, setLocalError] = useState<string | null>(null);
  const [notTrading, setNotTrading] = useState(false);
  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [otp, setOtp] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const [sending, setSending] = useState(false);
  // State flips after a re-render; this ref blocks a second click in the same tick.
  const inFlight = useRef(false);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  // A shared referral link (`/signup?ref=CODE`) is kept for the onboarding referral step.
  useEffect(() => {
    rememberReferralCode(location.search);
  }, [location.search]);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard');
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    return () => {
      clearError();
    };
  }, [clearError]);

  const details = {
    name: formData.name,
    phone: formData.phone,
    email: formData.email,
    password: formData.password,
    role: 'CASHIER',
  };

  const handleSubmit = async () => {
    if (inFlight.current) return;
    setLocalError(null);
    clearError();

    if (!notTrading) {
      setLocalError(NOT_TRADING_ERROR);
      return;
    }

    if (
      !formData.name ||
      !formData.phone ||
      !formData.email ||
      !formData.password ||
      !formData.confirmPassword
    ) {
      setLocalError('Please fill in all required fields');
      return;
    }

    const phone = formData.phone;
    if (!isIndianMobile(phone)) {
      setLocalError('Enter the 10-digit mobile number after +91');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setLocalError('Passwords do not match');
      return;
    }

    inFlight.current = true;
    try {
      await requestCode(details);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Signup failed. Please try again.');
    } finally {
      inFlight.current = false;
    }
  };

  // Asks for a code; when the server says none is needed, signs up straight away.
  async function requestCode(body: typeof details) {
    setSending(true);
    try {
      const res = await authApi.requestSignupOtp(body);
      if (!res.otpRequired) {
        await signup(body);
        navigate('/shop-selection');
        return;
      }
      setOtp('');
      setResendIn(res.resendAfterSeconds ?? DEFAULT_RESEND_SECONDS);
      setStep('otp');
    } finally {
      setSending(false);
    }
  }

  const handleResend = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLocalError(null);
    clearError();
    try {
      await requestCode(details);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not resend the code.');
    } finally {
      inFlight.current = false;
    }
  };

  const handleVerify = async () => {
    if (inFlight.current) return;
    setLocalError(null);
    clearError();
    if (!/^\d{6}$/.test(otp)) {
      setLocalError('Enter the 6-digit code');
      return;
    }
    inFlight.current = true;
    try {
      // The server checks this body against the one sent for the code, so it must not change.
      await signup({ ...details, otp });
      navigate('/shop-selection');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Signup failed. Please try again.');
    } finally {
      inFlight.current = false;
    }
  };

  const handleGoogleSuccess = async (credentialResponse: CredentialResponse) => {
    try {
      setLocalError(null);
      clearError();
      if (credentialResponse.credential) {
        await signup({
          idToken: credentialResponse.credential,
          signupType: 'google',
          role: 'CASHIER',
        });
        navigate('/shop-selection');
      } else {
        setLocalError('Google signup failed. No credential received.');
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Google signup failed. Please try again.';
      setLocalError(errorMessage);
    }
  };

  const handleGoogleError = () => {
    setLocalError('Google signup failed. Please try again.');
  };

  const clearErrors = () => {
    if (localError || error) {
      setLocalError(null);
      clearError();
    }
  };

  const displayError = localError || error;
  const busy = isLoading || sending;

  if (step === 'otp') {
    return (
      <Box className={journeyChrome.authShell}>
        <Box className={journeyChrome.authCard}>
          <Box className={journeyChrome.authCardBody}>
            <Box className={journeyChrome.authHeader}>
              <Text as="h1" className={journeyChrome.authTitle}>
                Verify your email
              </Text>
              <Text>
                We sent a 6-digit code to {maskEmail(formData.email)}. It can take up to a minute.
              </Text>
            </Box>

            {displayError ? <Alert variant="danger">{displayError}</Alert> : null}

            <Box className={journeyChrome.authForm}>
              <FormField label="Verification code" htmlFor="otp" required>
                <Input
                  id="otp"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="one-time-code"
                  placeholder="6-digit code"
                  value={otp}
                  onChange={(e) => {
                    setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                    clearErrors();
                  }}
                  disabled={busy}
                />
              </FormField>

              <Button
                variant="brand"
                className={journeyChrome.authSubmit}
                onClick={() => void handleVerify()}
                disabled={busy || otp.length !== 6}
                loading={isLoading}
                fullWidth
              >
                Verify
              </Button>

              <Button
                variant="ghost"
                onClick={() => void handleResend()}
                disabled={busy || resendIn > 0}
                fullWidth
              >
                {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
              </Button>
            </Box>

            <Box className={journeyChrome.authFooter}>
              Wrong email?{' '}
              <LinkButton
                onClick={() => {
                  setStep('details');
                  setLocalError(null);
                  clearError();
                }}
              >
                Change email
              </LinkButton>
            </Box>
          </Box>
        </Box>
      </Box>
    );
  }

  return (
    <Box className={journeyChrome.authShell}>
      <Box className={journeyChrome.authCard}>
        <Box className={journeyChrome.authCardBody}>
          <Box className={journeyChrome.authHeader}>
            <Text as="h1" className={journeyChrome.authTitle}>
              Create account
            </Text>
          </Box>

          {displayError ? <Alert variant="danger">{displayError}</Alert> : null}

          <Box className={journeyChrome.authForm}>
            <FormField
              label="Full Name"
              id="name"
              placeholder="Enter your full name"
              value={formData.name}
              onChange={(v) => {
                setFormData({ ...formData, name: v });
                clearErrors();
              }}
              required
              disabled={isLoading}
            />

            <FormField label="Phone" htmlFor="phone" required>
              <PhoneInput
                id="phone"
                placeholder="10-digit mobile"
                value={formData.phone}
                onChange={(digits) => {
                  setFormData({ ...formData, phone: digits });
                  clearErrors();
                }}
                required
                disabled={isLoading}
              />
            </FormField>

            <FormField
              label="Email"
              id="email"
              type="email"
              placeholder="Enter your email"
              value={formData.email}
              onChange={(v) => {
                setFormData({ ...formData, email: v });
                clearErrors();
              }}
              required
              disabled={isLoading}
            />

            <FormField
              label="Password"
              id="password"
              type="password"
              placeholder="Create a password"
              value={formData.password}
              onChange={(v) => {
                setFormData({ ...formData, password: v });
                clearErrors();
              }}
              required
              disabled={isLoading}
            />

            <FormField
              label="Confirm Password"
              id="confirmPassword"
              type="password"
              placeholder="Confirm your password"
              value={formData.confirmPassword}
              onChange={(v) => {
                setFormData({ ...formData, confirmPassword: v });
                clearErrors();
              }}
              required
              disabled={isLoading}
            />

            <Checkbox
              id="not-trading"
              required
              checked={notTrading}
              onChange={(e) => setNotTrading(e.target.checked)}
              disabled={isLoading}
              className={cn(journeyChrome.authCheckbox, journeyChrome.authConsent)}
              label={NOT_TRADING_LABEL}
            />

            <Checkbox
              required
              className={cn(journeyChrome.authCheckbox, journeyChrome.authConsent)}
              label={
                <>
                  I agree to the{' '}
                  <UiLink href="/terms" target="_blank" rel="noopener noreferrer">
                    Terms of Service
                  </UiLink>{' '}
                  and{' '}
                  <UiLink href="/privacy" target="_blank" rel="noopener noreferrer">
                    Privacy Policy
                  </UiLink>
                </>
              }
            />

            <Button
              variant="brand"
              className={journeyChrome.authSubmit}
              onClick={() => void handleSubmit()}
              disabled={busy}
              loading={busy}
              fullWidth
            >
              {busy ? 'Creating account…' : 'Create Account'}
            </Button>

            {/* Google refuses sign-in inside embedded windows, so the desktop app hides it (device.externalSignIn). */}
            {externalSignIn ? (
              <>
                <Divider label="or" />

                {/* Google signs up in one click, so it waits for the stock-market box too. */}
                {!notTrading ? (
                  <Text>Tick the stock market box above to sign up with Google.</Text>
                ) : null}
                <SocialAuthSlot>
                  {({ buttonWidth }) =>
                    notTrading ? (
                      <GoogleLogin
                        onSuccess={handleGoogleSuccess}
                        onError={handleGoogleError}
                        useOneTap={false}
                        auto_select={false}
                        theme="outline"
                        size="large"
                        type="standard"
                        shape="pill"
                        ux_mode="popup"
                        width={buttonWidth}
                      />
                    ) : null
                  }
                </SocialAuthSlot>
              </>
            ) : null}
          </Box>

          <Box className={journeyChrome.authFooter}>
            Already have an account? <Link to="/login">Sign in</Link>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
