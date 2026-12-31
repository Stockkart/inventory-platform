import { useEffect, useState } from 'react';
import { useNotify } from '@inventory-platform/session';
import { Alert, Box, Button, Inline, Stack, surfaceChrome } from '@inventory-platform/ui-kit';
import { shopsApi } from '../api/shops.api';
import {
  invoiceBrandingChoices,
  mergeBrandingAfterImageChange,
  type InvoiceBranding,
} from '../model';
import { InvoiceBrandingCard } from './InvoiceBrandingCard';

/**
 * Profile → Shop of an HR-only shop, which has no Invoice tab: the logo and signature its
 * payslips print. Saves only those choices, never the bill layout.
 */
export function ShopBrandingSection() {
  const [branding, setBranding] = useState<InvoiceBranding | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    shopsApi
      .getInvoiceSettings()
      .then((data) => {
        if (!cancelled) setBranding(data.branding ?? null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load the logo and signature');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <Alert variant="danger">{error}</Alert>;
  if (!branding) return null;

  const save = async () => {
    setSaving(true);
    try {
      const updated = await shopsApi.updateInvoiceSettings({
        branding: invoiceBrandingChoices(branding),
      });
      setBranding(updated.branding ?? null);
      useNotify.success('Logo and signature saved');
    } catch (err) {
      useNotify.error(err instanceof Error ? err.message : 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box className={surfaceChrome.profileCard}>
      <Box className={surfaceChrome.profileEditBody}>
        <Stack gap="md">
          <InvoiceBrandingCard
            forPayslips
            branding={branding}
            disabled={saving}
            onChange={setBranding}
            onImageChange={(kind, data) => {
              const saved = data.branding;
              if (saved) {
                setBranding((prev) =>
                  prev ? mergeBrandingAfterImageChange(prev, saved, kind) : saved,
                );
              }
            }}
          />
          {branding.canEdit ? (
            <Inline gap="sm" justify="end">
              <Button type="button" variant="solid" loading={saving} onClick={() => void save()}>
                Save logo and signature
              </Button>
            </Inline>
          ) : null}
        </Stack>
      </Box>
    </Box>
  );
}
