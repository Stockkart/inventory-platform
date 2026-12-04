import type { ReactNode } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router';
import {
  Box,
  Button,
  Inline,
  Link,
  ThemeMenu,
  useMatchMedia,
  surfaceChrome,
} from '@inventory-platform/ui-kit';
import { useAuthStore } from '@inventory-platform/session';

export interface HeaderProps {
  /** Full-width strip fixed directly under the nav row, e.g. the sale campaign. */
  banner?: ReactNode;
}

export function Header({ banner }: HeaderProps = {}) {
  const { isAuthenticated } = useAuthStore();
  const isMobile = useMatchMedia('(max-width: 768px)');
  const navigate = useNavigate();

  return (
    <Box as="header" width="full" className={surfaceChrome.planHeader}>
      <Inline
        maxWidth="xl"
        mx="auto"
        width="full"
        align="center"
        justify="between"
        className={surfaceChrome.planHeaderInner}
      >
        <RouterLink to="/">
          <img
            src="/assets/logo/STOCKKART-3x.png"
            alt="StockKart"
            className={surfaceChrome.planBrandLogo}
          />
        </RouterLink>

        {!isMobile ? (
          <Box as="nav" display="flex" gap="lg" align="center" justify="center">
            <Link href="/#features" tone="nav">
              Features
            </Link>
            <Link href="/plans" tone="nav">
              Pricing
            </Link>
            <Link href="/about" tone="nav">
              About
            </Link>
            <Link href="/download" tone="nav">
              Download
            </Link>
          </Box>
        ) : null}

        <Inline gap="sm" align="center">
          <ThemeMenu />
          {isAuthenticated ? (
            <Button variant="brand" size="md" onClick={() => navigate('/dashboard')}>
              Dashboard
            </Button>
          ) : (
            <>
              {!isMobile ? (
                <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>
                  Sign In
                </Button>
              ) : null}
              <Button variant="brand" size="md" onClick={() => navigate('/signup')}>
                Get Started
              </Button>
            </>
          )}
        </Inline>
      </Inline>
      {banner}
    </Box>
  );
}
