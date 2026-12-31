import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Maximize2, Minimize2 } from 'lucide-react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardBody,
  CenteredLoader,
  FormField,
  Inline,
  Input,
  Link,
  SegmentedControl,
  Spinner,
  Stack,
  Switch,
  Text,
  Textarea,
  hrChrome,
} from '@inventory-platform/ui-kit';
import { useAuthStore, useNotify, usePlanStatusStore } from '@inventory-platform/session';
import { isHrShop } from '@inventory-platform/contracts';
import {
  MAX_PAYSLIP_FOOTER_NOTE,
  MAX_PAYSLIP_HEADER_NOTE,
  MAX_PAYSLIP_TITLE,
  PAYSLIP_ACCENTS,
  PAYSLIP_LAYOUT_OPTIONS,
  PAYSLIP_SECTION_LABELS,
  payslipTemplateOf,
  payslipTemplateToSend,
  payslipTextError,
  type HrSettingsResponse,
  type PayslipLayout,
  type PayslipSections,
  type PayslipTemplate,
} from '@inventory-platform/hr/types';
import { usePayslipPreviewQuery, useUpdateHrSettingsMutation } from '../queries/hooks';

/** Where the bill logo and signature are uploaded (Profile → Invoice). */
export const INVOICE_PICTURES_PATH = '/dashboard/profile?tab=invoice';

/** An HR-only shop has no Invoice tab; its pictures are uploaded on the Shop tab. */
const HR_SHOP_PICTURES_PATH = '/dashboard/profile?tab=shop';

/** The preview waits this long after the last change, like the invoice preview. */
export const PAYSLIP_PREVIEW_DEBOUNCE_MS = 400;

const EXPAND_BUTTON_ID = 'payslip-preview-expand';

export interface PayslipTemplateCardProps {
  settings: HrSettingsResponse;
  readOnly: boolean;
}

/** The preview page on white with a small margin, as the paper sheet shows it. */
function wrapPreviewHtml(html: string): string {
  const style =
    '<style id="sk-payslip-preview">html, body { background: #fff; } ' +
    'body { margin: 12px !important; box-sizing: border-box !important; }</style>';
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${style}</head>`) : `${style}${html}`;
}

function count(value: string | null | undefined): number {
  return [...(value ?? '').trim()].length;
}

/**
 * HR settings → Payroll → Payslip (payslip-template T1–T4): the shop's payslip look, with a live
 * preview of a sample payslip beside the controls. The choice applies to every payslip: the
 * download, emailed payslips and the Team app. Changing it needs MANAGE_SETTINGS; the preview
 * does too, so a read-only viewer sees the saved choices without it.
 */
export function PayslipTemplateCard({ settings, readOnly }: PayslipTemplateCardProps) {
  const saved = useMemo(() => payslipTemplateOf(settings), [settings]);
  const [draft, setDraft] = useState<PayslipTemplate>(saved);
  const save = useUpdateHrSettingsMutation();
  const navigate = useNavigate();
  const shopId = useAuthStore((s) => s.user?.shopId);
  const hrShop = usePlanStatusStore((s) =>
    isHrShop(shopId ? s.byShopId[shopId]?.verticalId : undefined),
  );
  const picturesPath = hrShop ? HR_SHOP_PICTURES_PATH : INVOICE_PICTURES_PATH;
  const picturesPage = hrShop ? 'Profile → Shop' : 'Profile → Invoice';
  const picturesFrom = hrShop ? `from ${picturesPage}` : 'from your bills';
  const pictures = settings.payslipPictures ?? { logo: false, signature: false };

  useEffect(() => {
    setDraft(saved);
  }, [saved]);

  const textError = payslipTextError(draft);

  // The preview follows the controls after a short pause; a text over its limit is not sent.
  const [previewTemplate, setPreviewTemplate] = useState<PayslipTemplate | null>(() =>
    readOnly ? null : payslipTemplateToSend(saved),
  );
  useEffect(() => {
    if (readOnly || textError) return;
    const timer = window.setTimeout(
      () => setPreviewTemplate(payslipTemplateToSend(draft)),
      PAYSLIP_PREVIEW_DEBOUNCE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [draft, readOnly, textError]);
  const preview = usePayslipPreviewQuery(readOnly ? null : previewTemplate);
  const previewHtml = useMemo(
    () => (preview.data ? wrapPreviewHtml(preview.data) : null),
    [preview.data],
  );

  const [expanded, setExpanded] = useState(false);
  const applyExpanded = (next: boolean) => {
    setExpanded(next);
    // Key presses inside the frame never reach this page: take focus back to the button so the
    // next Esc works.
    requestAnimationFrame(() => document.getElementById(EXPAND_BUTTON_ID)?.focus());
  };
  const toggleExpanded = useEffectEvent(() => applyExpanded(!expanded));

  useEffect(() => {
    if (readOnly) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // Esc belongs to the browser's own full screen, and to an open dialog.
      if (document.fullscreenElement) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      event.preventDefault();
      toggleExpanded();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [readOnly]);

  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [expanded]);

  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const fitFrame = (frame: HTMLIFrameElement | null) => {
    if (!frame) return;
    try {
      const doc = frame.contentDocument;
      const body = doc?.body;
      if (!doc || !body) return;
      // Measured from the body, not the document: the document is never shorter than the frame,
      // so sizing from it would grow the frame on every resize.
      const style = doc.defaultView?.getComputedStyle(body);
      const margins =
        (parseFloat(style?.marginTop ?? '') || 0) + (parseFloat(style?.marginBottom ?? '') || 0);
      frame.style.height = `${Math.max(Math.ceil(body.scrollHeight + margins), 480) + 8}px`;
    } catch {
      // the frame cannot be read: keep the height from the stylesheet
    }
  };
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => fitFrame(frame));
    observer.observe(frame);
    return () => observer.disconnect();
  }, [previewHtml]);

  const disabled = readOnly || save.isPending;
  const set = <K extends keyof PayslipTemplate>(key: K, value: PayslipTemplate[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const setSection = (key: keyof PayslipSections, value: boolean) =>
    setDraft((d) => ({ ...d, sections: { ...d.sections, [key]: value } }));

  const handleSave = () => {
    if (textError) return;
    save.mutate(
      { payslip: payslipTemplateToSend(draft), revision: settings.revision ?? null },
      {
        onSuccess: () => useNotify.success('Payslip saved'),
        onError: (err) => useNotify.error(err.message || 'Could not save the payslip'),
      },
    );
  };

  const pictureHint = (has: boolean, what: 'logo' | 'signature') =>
    has ? (
      <Text variant="caption" color="muted">
        {what === 'logo'
          ? `The logo ${picturesFrom}, in the same place and size.`
          : `The signature ${picturesFrom}, above "Authorised Signatory". It replaces the line that says no signature is needed.`}
      </Text>
    ) : (
      <Text variant="caption" color="muted">
        No {what} yet. Add it in{' '}
        <Link
          href={picturesPath}
          onClick={(e) => {
            e.preventDefault();
            navigate(picturesPath);
          }}
        >
          {picturesPage}
        </Link>
        .
      </Text>
    );

  return (
    <Card>
      <CardBody>
        <Stack gap="md">
          <Stack gap="xs">
            <Text variant="heading4" as="h3">
              Payslip
            </Text>
            <Text color="secondary">
              How your payslips look: the download, emailed payslips and the Team app all use it,
              also for months already paid.
            </Text>
          </Stack>

          <Box className={hrChrome.hrPayslipLayout}>
            <Box className={hrChrome.hrPayslipControls}>
              <Stack gap="xs">
                <Text weight="semibold">Layout</Text>
                <SegmentedControl<PayslipLayout>
                  aria-label="Payslip layout"
                  value={draft.layout}
                  options={PAYSLIP_LAYOUT_OPTIONS}
                  onChange={(v) => set('layout', v)}
                  disabled={disabled}
                />
                <Text variant="caption" color="muted">
                  {draft.layout === 'COMPACT'
                    ? 'One column, the day counts on one line: fits more on a page.'
                    : 'Earnings and deductions side by side.'}
                </Text>
              </Stack>

              <Stack gap="xs">
                <Text weight="semibold">Colour</Text>
                <Box className={hrChrome.hrPayslipSwatches} role="group" aria-label="Colour">
                  {PAYSLIP_ACCENTS.map((a) => (
                    <Button
                      key={a.value}
                      type="button"
                      variant="outline"
                      size="sm"
                      className={hrChrome.hrPayslipSwatch}
                      aria-pressed={draft.accent === a.value}
                      disabled={disabled}
                      onClick={() => set('accent', a.value)}
                      leftIcon={
                        <Box
                          as="span"
                          className={hrChrome.hrPayslipSwatchDot}
                          style={{ background: a.hex }}
                          aria-hidden
                        />
                      }
                    >
                      {a.label}
                    </Button>
                  ))}
                </Box>
                <Text variant="caption" color="muted">
                  For the header, the table headings and the net pay.
                </Text>
              </Stack>

              <Stack gap="xs">
                <Text weight="semibold">Pictures</Text>
                <Switch
                  label="Show logo"
                  checked={draft.showLogo}
                  disabled={disabled}
                  onChange={(e) => set('showLogo', e.target.checked)}
                />
                {pictureHint(pictures.logo, 'logo')}
                <Switch
                  label="Show signature"
                  checked={draft.showSignature}
                  disabled={disabled}
                  onChange={(e) => set('showSignature', e.target.checked)}
                />
                {pictureHint(pictures.signature, 'signature')}
              </Stack>

              <Stack gap="xs">
                <Text weight="semibold">Show on the payslip</Text>
                <Box className={hrChrome.hrPayslipSections}>
                  {PAYSLIP_SECTION_LABELS.map(({ key, label }) => (
                    <Switch
                      key={key}
                      label={label}
                      checked={draft.sections[key]}
                      disabled={disabled}
                      onChange={(e) => setSection(key, e.target.checked)}
                    />
                  ))}
                </Box>
                <Text variant="caption" color="muted">
                  Only the last 4 digits of a bank account are ever printed.
                </Text>
              </Stack>

              <FormField
                label="Title"
                id="hr-payslip-title"
                hint={`${count(draft.title)}/${MAX_PAYSLIP_TITLE}. Printed as "${
                  draft.title.trim() || 'Payslip'
                } for April 2025". Empty = Payslip.`}
              >
                <Input
                  id="hr-payslip-title"
                  value={draft.title}
                  maxLength={MAX_PAYSLIP_TITLE + 10}
                  disabled={disabled}
                  hasError={count(draft.title) > MAX_PAYSLIP_TITLE}
                  onChange={(e) => set('title', e.target.value)}
                />
              </FormField>
              <FormField
                label="Note under the header (optional)"
                id="hr-payslip-header-note"
                hint={`${count(draft.headerNote)}/${MAX_PAYSLIP_HEADER_NOTE}, e.g. Confidential`}
              >
                <Textarea
                  id="hr-payslip-header-note"
                  rows={2}
                  value={draft.headerNote ?? ''}
                  disabled={disabled}
                  hasError={count(draft.headerNote) > MAX_PAYSLIP_HEADER_NOTE}
                  onChange={(e) => set('headerNote', e.target.value)}
                />
              </FormField>
              <FormField
                label="Footer note (optional)"
                id="hr-payslip-footer-note"
                hint={`${count(
                  draft.footerNote,
                )}/${MAX_PAYSLIP_FOOTER_NOTE}, e.g. who to ask about pay`}
              >
                <Textarea
                  id="hr-payslip-footer-note"
                  rows={3}
                  value={draft.footerNote ?? ''}
                  disabled={disabled}
                  hasError={count(draft.footerNote) > MAX_PAYSLIP_FOOTER_NOTE}
                  onChange={(e) => set('footerNote', e.target.value)}
                />
              </FormField>

              {textError ? (
                <Text color="danger" role="alert">
                  {textError}
                </Text>
              ) : null}
              {readOnly ? null : (
                <Inline gap="sm" justify="end">
                  <Button
                    type="button"
                    variant="solid"
                    loading={save.isPending}
                    disabled={Boolean(textError)}
                    onClick={handleSave}
                  >
                    Save payslip
                  </Button>
                </Inline>
              )}
            </Box>

            <Box
              className={
                expanded
                  ? `${hrChrome.hrPayslipPreview} ${hrChrome.hrPayslipPreviewExpanded}`
                  : hrChrome.hrPayslipPreview
              }
            >
              <Box className={hrChrome.hrPayslipPreviewToolbar}>
                <Stack gap="xs">
                  <Text weight="semibold">Preview</Text>
                  <Text variant="caption" color="muted">
                    Sample figures, not a real employee&apos;s pay.
                  </Text>
                </Stack>
                {readOnly ? null : (
                  <Inline gap="sm" align="center">
                    {preview.isFetching ? (
                      <Inline gap="xs" align="center">
                        <Spinner size="sm" />
                        <Text variant="caption" color="secondary">
                          Updating…
                        </Text>
                      </Inline>
                    ) : null}
                    <Button
                      id={EXPAND_BUTTON_ID}
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-pressed={expanded}
                      leftIcon={expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                      onClick={() => applyExpanded(!expanded)}
                    >
                      {expanded ? 'Exit full screen' : 'Expand'}
                    </Button>
                  </Inline>
                )}
              </Box>

              {readOnly ? (
                <Alert variant="info">The preview is for people who can change HR settings.</Alert>
              ) : (
                <>
                  {preview.error ? (
                    <Alert variant="danger">
                      {preview.error.message || 'Could not show the preview'}
                    </Alert>
                  ) : null}
                  <Box className={hrChrome.hrPayslipStage}>
                    {previewHtml ? (
                      <Box className={hrChrome.hrPayslipPaper}>
                        <iframe
                          ref={frameRef}
                          title="Payslip preview"
                          srcDoc={previewHtml}
                          sandbox="allow-same-origin"
                          className={hrChrome.hrPayslipFrame}
                          onLoad={(e) => fitFrame(e.currentTarget)}
                        />
                      </Box>
                    ) : preview.error ? null : (
                      <CenteredLoader label="Making the preview…" />
                    )}
                  </Box>
                  <Text variant="caption" color="muted">
                    Press Esc to {expanded ? 'close the' : 'expand the'} preview.
                  </Text>
                </>
              )}
            </Box>
          </Box>
        </Stack>
      </CardBody>
    </Card>
  );
}
