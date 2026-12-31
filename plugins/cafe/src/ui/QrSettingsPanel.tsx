import { useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { compressInvoiceImage, pickedImageProblem } from '@inventory-platform/product';
import { shopMenuApi } from '@inventory-platform/product/api';
import { useNotify } from '@inventory-platform/session';
import {
  INVOICE_BRANDING_ACCEPT,
  invoiceBrandingFileProblem,
} from '@inventory-platform/user/types';
import {
  Badge,
  Box,
  Button,
  Card,
  FormField,
  Icon,
  Input,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  fileDropzone,
  productChrome,
} from '@inventory-platform/ui-kit';
import { useSaveCafeQrSettingsMutation } from '../queries/tables';
import type { CafePaymentTiming, CafeQrSettings, CafeQrSettingsInput } from '../types/tables';
import { useMenuPhotoThumbnail } from './useMenuPhotoThumbnail';

const UPI_ID = /^[\w.-]{2,}@[a-z][\w.-]*$/i;

function inputOf(saved: CafeQrSettings): CafeQrSettingsInput {
  return {
    enabled: saved.enabled,
    paymentTiming: saved.paymentTiming,
    showUpi: saved.showUpi,
    upiId: saved.upiId,
    upiQrImageUrl: saved.upiQrImageUrl,
    upiQrPhotoKey: saved.upiQrPhotoKey ?? null,
    // Missing means allowed, the server's default.
    multipleCustomersPerTable: saved.multipleCustomersPerTable ?? true,
  };
}

/** "On · Pay last · Many guests a table · UPI shown", or "Off". */
export function qrSummary(s: CafeQrSettingsInput): string {
  if (!s.enabled) return 'Off: guests cannot order from their phone';
  return [
    'On',
    s.paymentTiming === 'PAY_FIRST' ? 'Pay first' : 'Pay last',
    s.multipleCustomersPerTable ? 'Many guests a table' : 'One guest a table',
    s.showUpi ? 'UPI shown' : 'UPI hidden',
  ].join(' · ');
}

const hasUpi = (s: CafeQrSettingsInput) =>
  Boolean(s.upiId?.trim() || s.upiQrPhotoKey || s.upiQrImageUrl);

/**
 * QR ordering as one line that opens (cafe menu-tables T4): every change is saved as it is made,
 * like the tables beside it, so there is no Save button. A change the server refuses is undone on
 * screen with its reason.
 */
export function QrSettingsPanel({ saved }: { saved: CafeQrSettings }) {
  const notify = useNotify;
  const save = useSaveCafeQrSettingsMutation();
  const [draft, setDraft] = useState<CafeQrSettingsInput>(() => inputOf(saved));
  const [open, setOpen] = useState(false);
  const [upiText, setUpiText] = useState(saved.upiId ?? '');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastGood = useRef(draft);
  const scanner = useMenuPhotoThumbnail(draft.upiQrPhotoKey);

  const apply = (patch: Partial<CafeQrSettingsInput>, said = 'Saved') => {
    const next = { ...draft, ...patch };
    setDraft(next);
    // Showing UPI needs something to show; it is saved once there is.
    if (next.showUpi && !hasUpi(next)) return;
    save.mutateAsync(next).then(
      () => {
        lastGood.current = next;
        notify.success(said);
      },
      (error: unknown) => {
        setDraft(lastGood.current);
        setUpiText(lastGood.current.upiId ?? '');
        notify.error(error instanceof Error ? error.message : 'Not saved. Try again.');
      },
    );
  };

  const saveUpiId = () => {
    const id = upiText.trim();
    if (id === (draft.upiId ?? '')) return;
    if (id && !UPI_ID.test(id)) {
      notify.error('UPI id looks wrong, expected something like shop@okaxis');
      return;
    }
    apply({ upiId: id || null }, 'UPI id saved');
  };

  const pickScanner = async (file: File) => {
    const problem =
      invoiceBrandingFileProblem({ name: file.name, type: file.type, size: 0 }) ??
      pickedImageProblem(file, 'Scanner picture');
    if (problem) {
      notify.error(problem);
      return;
    }
    setUploading(true);
    try {
      const shrunk = await compressInvoiceImage(file, { maxSide: 1200, quality: 0.9 });
      const { photoKey } = await shopMenuApi.uploadPhoto(shrunk);
      apply({ upiQrPhotoKey: photoKey, upiQrImageUrl: null }, 'Scanner picture saved');
    } catch (error) {
      notify.error(error instanceof Error ? error.message : 'The picture could not be uploaded');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card className={productChrome.cafeQrPanel}>
      <Button
        type="button"
        variant="ghost"
        className={productChrome.cafeQrPanelHead}
        aria-expanded={open}
        aria-controls="cafe-qr-settings"
        onClick={() => setOpen(!open)}
      >
        <Box as="span" className={productChrome.cafeQrPanelTitle}>
          <Text as="span" weight="semibold">
            QR ordering
          </Text>
          {draft.enabled ? <Badge variant="success">On</Badge> : <Badge>Off</Badge>}
        </Box>
        <Text
          as="span"
          variant="caption"
          color="secondary"
          className={productChrome.cafeQrPanelSummary}
        >
          {qrSummary(draft)}
        </Text>
        <Box as="span" className={productChrome.cafeQrPanelChange}>
          {open ? 'Close' : 'Change'}
          <Icon icon={open ? ChevronUp : ChevronDown} size="sm" aria-hidden />
        </Box>
      </Button>
      {open ? (
        <Box id="cafe-qr-settings" className={productChrome.cafeQrPanelBody}>
          <Switch
            label="Guests can order from their phone"
            checked={draft.enabled}
            disabled={save.isPending}
            onChange={(e) =>
              apply(
                { enabled: e.target.checked },
                e.target.checked ? 'QR ordering is on' : 'QR ordering is off',
              )
            }
          />
          <Stack gap="xs">
            <Text weight="semibold">When do guests pay?</Text>
            <SegmentedControl<CafePaymentTiming>
              aria-label="When do guests pay?"
              value={draft.paymentTiming}
              disabled={save.isPending}
              onChange={(paymentTiming) => apply({ paymentTiming })}
              options={[
                { value: 'PAY_LAST', label: 'After eating' },
                { value: 'PAY_FIRST', label: 'Before cooking' },
              ]}
            />
            <Text variant="caption" color="secondary">
              {draft.paymentTiming === 'PAY_FIRST'
                ? 'The kitchen ticket waits until you confirm the payment.'
                : 'Guests pay at the counter after eating.'}
            </Text>
          </Stack>
          <Stack gap="xs">
            <Switch
              label="More than one guest can order at a table"
              checked={draft.multipleCustomersPerTable}
              disabled={save.isPending}
              onChange={(e) => apply({ multipleCustomersPerTable: e.target.checked })}
            />
            <Text variant="caption" color="secondary">
              {draft.multipleCustomersPerTable
                ? 'Each guest who scans gets their own bill.'
                : 'Only the first guest can order until their bill is done.'}
            </Text>
          </Stack>
          <Switch
            label="Show my UPI on the guest's phone"
            checked={draft.showUpi}
            disabled={save.isPending}
            onChange={(e) => apply({ showUpi: e.target.checked })}
          />
          {draft.showUpi ? (
            <Box className={productChrome.cafeQrUpi}>
              <FormField label="UPI id" htmlFor="qr-upi-id">
                <Input
                  id="qr-upi-id"
                  value={upiText}
                  placeholder="shopname@okaxis"
                  onChange={(e) => setUpiText(e.target.value)}
                  onBlur={saveUpiId}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      saveUpiId();
                    }
                  }}
                />
              </FormField>
              <Stack gap="xs">
                <Text weight="semibold">Scanner picture</Text>
                <Box className={productChrome.cafeQrScanner}>
                  {scanner.url ? (
                    <img
                      src={scanner.url}
                      alt="Your UPI scanner"
                      className={productChrome.cafeQrScannerImg}
                    />
                  ) : draft.upiQrImageUrl ? (
                    <Text variant="caption" color="secondary">
                      Using a picture link
                    </Text>
                  ) : (
                    <Text variant="caption" color="secondary">
                      None
                    </Text>
                  )}
                  <Stack gap="xs">
                    <Input
                      ref={fileRef}
                      type="file"
                      accept={INVOICE_BRANDING_ACCEPT}
                      aria-label="UPI scanner picture"
                      className={fileDropzone.fileInput}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) void pickScanner(file);
                      }}
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      loading={uploading}
                      onClick={() => fileRef.current?.click()}
                    >
                      {draft.upiQrPhotoKey || draft.upiQrImageUrl
                        ? 'Change picture'
                        : 'Upload picture'}
                    </Button>
                    {draft.upiQrPhotoKey || draft.upiQrImageUrl ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={uploading || save.isPending}
                        onClick={() =>
                          apply(
                            { upiQrPhotoKey: null, upiQrImageUrl: null },
                            'Scanner picture removed',
                          )
                        }
                      >
                        Remove
                      </Button>
                    ) : null}
                  </Stack>
                </Box>
              </Stack>
              {!hasUpi(draft) ? (
                <Text variant="caption" color="secondary">
                  Add a UPI id or a scanner picture to show it.
                </Text>
              ) : null}
            </Box>
          ) : null}
          <Text variant="caption" color="secondary">
            You always confirm a payment yourself, and nothing reaches the kitchen until you send
            it.
          </Text>
        </Box>
      ) : null}
    </Card>
  );
}
