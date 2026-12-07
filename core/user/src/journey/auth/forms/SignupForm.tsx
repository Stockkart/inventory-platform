import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router';
import { GoogleLogin, type CredentialResponse } from '@react-oauth/google';
import { getDevice } from '@inventory-platform/device';
import { useAuthStore } from '@inventory-platform/session';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Divider,
  FormField,
  Link as UiLink,
  PhoneInput,
  SocialAuthSlot,
  isIndianMobile,
  Text,
  cn,
  journeyChrome,
} from '@inventory-platform/ui-kit';
import { rememberReferralCode } from '../../onboarding/referral';

export function SignupForm() {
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

  const handleSubmit = async () => {
    setLocalError(null);
    clearError();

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

    try {
      await signup({
        name: formData.name,
        phone,
        email: formData.email,
        password: formData.password,
        role: 'CASHIER',
      });
      navigate('/shop-selection');
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Signup failed. Please try again.';
      setLocalError(errorMessage);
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
              disabled={isLoading}
              loading={isLoading}
              fullWidth
            >
              {isLoading ? 'Creating account…' : 'Create Account'}
            </Button>

            {/* Google refuses sign-in inside embedded windows, so the desktop app hides it (device.externalSignIn). */}
            {getDevice().externalSignIn ? (
              <>
                <Divider label="or" />

                <SocialAuthSlot>
                  {({ buttonWidth }) => (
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
                  )}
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
