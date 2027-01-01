import { Fragment, useEffect, useEffectEvent, useRef, useState } from 'react';
import { FileText, Maximize2, Minimize2, Printer, Receipt } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { getSkipPrintOptions, setSkipPrintOptions, useNotify } from '@inventory-platform/session';
import {
  Alert,
  Box,
  Button,
  CenteredLoader,
  FormField,
  Inline,
  Spinner,
  Stack,
  Switch,
  Text,
  Textarea,
  cn,
  surfaceChrome,
} from '@inventory-platform/ui-kit';
import { shopsApi } from '../api/shops.api';
import {
  INVOICE_FIELD_TOGGLES,
  invoiceBrandingChoices,
  mergeBrandingAfterImageChange,
  type InvoiceBillingModePreview,
  type InvoiceBranding,
  type InvoiceBrandingKind,
  type InvoiceFieldVisibility,
  type InvoicePrinterType,
  type InvoiceSettingsResponse,
  type InvoiceShopValueKey,
  type ShopDetailResponse,
} from '@inventory-platform/user/types';
import { InvoiceBrandingCard } from './InvoiceBrandingCard';

const PREVIEW_DEBOUNCE_MS = 400;

/** Focus target after toggling — see applyPreviewExpanded for why this matters. */
const PREVIEW_EXPAND_BUTTON_ID = 'invoice-preview-expand';
const HINT_VISIBLE_MS = 5000;

/** Each hint is offered once, ever. Clear these keys to see them again. */
const HINT_SEEN_ENTER = 'sk.invoicePreview.hintEnterSeen';
const HINT_SEEN_EXIT = 'sk.invoicePreview.hintExitSeen';

/** localStorage throws in private mode and sandboxed frames; a storage failure
 *  must never take the expand toggle down with it. */
function hintSeen(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function markHintSeen(key: string): void {
  try {
    localStorage.setItem(key, '1');
  } catch {
    /* storage unavailable — the hint simply offers itself again next time */
  }
}

const PRINTER_OPTIONS: Array<{
  value: InvoicePrinterType;
  title: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    value: 'NORMAL',
    title: 'Normal',
    description: 'A4 laser / inkjet',
    icon: FileText,
  },
  {
    value: 'DOT_MATRIX',
    title: 'Dot matrix',
    description: '10×12 in continuous form',
    icon: Printer,
  },
  {
    value: 'THERMAL_3INCH',
    title: 'Thermal (3-inch)',
    description: '80mm receipt roll',
    icon: Receipt,
  },
  {
    value: 'THERMAL_2INCH',
    title: 'Thermal (2-inch)',
    description: '58mm receipt roll',
    icon: Receipt,
  },
];

const GROUP_LABELS: Record<(typeof INVOICE_FIELD_TOGGLES)[number]['group'], string> = {
  parties: 'Parties',
  money: 'Totals',
  columns: 'Line columns',
  footer: 'Footer',
};

const MODE_HELP = {
  REGULAR:
    'Tax invoice layout for completed Regular (GST) sales. Controls seller, buyer, tax columns, and signatures.',
  BASIC:
    'Shared estimate template for Basic bills and Scan & Sell estimates. Tax is hidden on Basic bills and shown automatically on Regular (GST) estimates.',
} as const;

function cloneFields(fields: InvoiceFieldVisibility): InvoiceFieldVisibility {
  return { ...fields };
}

function shopFieldPresent(
  shop: ShopDetailResponse | null,
  key: InvoiceShopValueKey | undefined,
): boolean {
  if (!key) return true;
  if (!shop) return true;
  switch (key) {
    case 'name':
      return Boolean(shop.name?.trim());
    case 'address': {
      const loc = shop.location;
      return Boolean(
        loc?.primaryAddress?.trim() ||
          loc?.secondaryAddress?.trim() ||
          loc?.city?.trim() ||
          loc?.state?.trim() ||
          loc?.pin?.trim(),
      );
    }
    case 'tagline':
      return Boolean(shop.tagline?.trim());
    case 'phone':
      return Boolean(shop.contactPhone?.trim());
    case 'email':
      return Boolean(shop.contactEmail?.trim());
    case 'gstin':
      return Boolean(shop.gstinNo?.trim());
    case 'pan':
      return Boolean(shop.panNo?.trim());
    case 'dlNo':
      return Boolean(shop.dlNo?.trim());
    case 'fssai':
      return Boolean(shop.fssai?.trim());
    default:
      return true;
  }
}

/** Preview width of each receipt roll; a printer not listed here takes sheets. */
const ROLL_PREVIEW_WIDTH: Partial<Record<InvoicePrinterType, string>> = {
  THERMAL_3INCH: '74mm',
  THERMAL_2INCH: '48mm',
};

/** Soften iframe preview so thermal/A4 sit cleanly on the paper sheet. */
function wrapPreviewHtml(html: string, printerType: InvoicePrinterType): string {
  const rollWidth = ROLL_PREVIEW_WIDTH[printerType];
  const previewCss = rollWidth
    ? `
      html { background: #fff; }
      body {
        margin: 10px auto !important;
        padding: 0 4px !important;
        width: ${rollWidth} !important;
        max-width: 100% !important;
        box-sizing: border-box !important;
      }
    `
    : printerType === 'DOT_MATRIX'
    ? `
      html, body { background: #fff; }
      body {
        margin: 8px !important;
        box-sizing: border-box !important;
      }
      pre {
        font-family: Courier, "Courier New", monospace !important;
        line-height: 1.0 !important;
        white-space: pre !important;
      }
    `
    : `
      html, body { background: #fff; }
      body { margin: 12px !important; box-sizing: border-box !important; }
    `;
  const styleTag = `<style id="sk-invoice-preview">${previewCss}</style>`;
  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `${styleTag}</head>`);
  }
  return `${styleTag}${html}`;
}

/**
 * The server sets dot-matrix text at a fixed pitch for a page about 650px wide. On a
 * narrower sheet (a 1366px Windows laptop with the sidebar open) the right of every
 * line fell off the paper, so the page is zoomed to make its widest line exactly fit
 * the sheet: down on a narrow pane, up (to a limit) in the expanded preview.
 * Measured at zoom 1 each time so repeated fits never compound.
 */
const DOT_MATRIX_MAX_ZOOM = 1.6;

function fitDotMatrixPreview(doc: Document): void {
  const pre = doc.querySelector('pre');
  const body = doc.body;
  if (!pre || !body) return;
  const style = body.style as CSSStyleDeclaration & { zoom?: string };
  style.zoom = '1';
  const available = doc.documentElement.clientWidth;
  if (available <= 0) return;
  // scrollWidth never reports less than the box, so shrink the box to its text first;
  // otherwise a page already wider than the text would always measure as "fits".
  pre.style.width = 'max-content';
  const box = pre.getBoundingClientRect();
  const needed = box.left + Math.max(pre.scrollWidth, box.width) + box.left;
  pre.style.width = '';
  if (needed <= 0) return;
  style.zoom = Math.min(available / needed, DOT_MATRIX_MAX_ZOOM).toFixed(4);
}

function paperClassForPrinter(printerType: InvoicePrinterType): string {
  if (printerType === 'THERMAL_3INCH') {
    return cn(surfaceChrome.invoicePreviewPaper, surfaceChrome.invoicePreviewPaperThermal);
  }
  if (printerType === 'THERMAL_2INCH') {
    return cn(
      surfaceChrome.invoicePreviewPaper,
      surfaceChrome.invoicePreviewPaperThermal,
      surfaceChrome.invoicePreviewPaperThermalNarrow,
    );
  }
  if (printerType === 'DOT_MATRIX') {
    return cn(surfaceChrome.invoicePreviewPaper, surfaceChrome.invoicePreviewPaperDotMatrix);
  }
  return surfaceChrome.invoicePreviewPaper;
}

export function InvoiceSettingsSection() {
  const [skipPrintOptions, setSkipOnThisDevice] = useState(getSkipPrintOptions);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { success: notifySuccess, error: notifyError } = useNotify;

  const [defaultPrinterType, setDefaultPrinterType] = useState<InvoicePrinterType>('NORMAL');
  const [footerNote, setFooterNote] = useState('');
  const [regularFields, setRegularFields] = useState<InvoiceFieldVisibility | null>(null);
  const [basicFields, setBasicFields] = useState<InvoiceFieldVisibility | null>(null);
  /** Logo, signature and watermark. Null when the server does not offer them. */
  const [branding, setBranding] = useState<InvoiceBranding | null>(null);
  const [editMode, setEditMode] = useState<InvoiceBillingModePreview>('REGULAR');
  const [shop, setShop] = useState<ShopDetailResponse | null>(null);

  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const previewSeq = useRef(0);

  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [shortcutHint, setShortcutHint] = useState<string | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enterHintOffered = useRef(false);

  const applySettings = (data: InvoiceSettingsResponse) => {
    setDefaultPrinterType(data.defaultPrinterType);
    setFooterNote(data.footerNote ?? '');
    setRegularFields(cloneFields(data.regularFields));
    setBasicFields(cloneFields(data.basicFields));
    setBranding(data.branding ?? null);
  };

  /** Only an editor may send image choices; the server refuses them from anyone else. */
  const brandingRequestPart = () =>
    branding?.canEdit ? { branding: invoiceBrandingChoices(branding) } : {};

  /** An upload or removal is already saved; unsaved edits elsewhere in the form stay as typed. */
  const handleBrandingImageChange = (kind: InvoiceBrandingKind, data: InvoiceSettingsResponse) => {
    const saved = data.branding;
    if (!saved) return;
    setBranding((prev) => (prev ? mergeBrandingAfterImageChange(prev, saved, kind) : saved));
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const data = await shopsApi.getInvoiceSettings();
        if (!cancelled) applySettings(data);
        try {
          const shopData = await shopsApi.getActiveShop();
          if (!cancelled) setShop(shopData);
        } catch {
          if (!cancelled) setShop(null);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load invoice settings');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshPreview = useEffectEvent(async () => {
    if (!regularFields || !basicFields) return;
    const seq = ++previewSeq.current;
    setPreviewLoading(true);
    setPreviewError(null);
    try {
      const html = await shopsApi.previewInvoiceSettings({
        defaultPrinterType,
        footerNote,
        regularFields,
        basicFields,
        ...brandingRequestPart(),
        previewBillingMode: editMode,
        previewPrinterType: defaultPrinterType,
      });
      if (seq !== previewSeq.current) return;
      setPreviewHtml(wrapPreviewHtml(html, defaultPrinterType));
    } catch (err) {
      if (seq !== previewSeq.current) return;
      setPreviewError(err instanceof Error ? err.message : 'Failed to generate preview');
    } finally {
      if (seq === previewSeq.current) setPreviewLoading(false);
    }
  });

  useEffect(() => {
    if (!regularFields || !basicFields) return;
    const timer = window.setTimeout(() => {
      void refreshPreview();
    }, PREVIEW_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
    // `branding` is a new object after every upload and removal, so those refresh the preview too.
  }, [defaultPrinterType, footerNote, regularFields, basicFields, branding, editMode]);

  const clearHint = () => {
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = null;
    setShortcutHint(null);
  };

  const showHint = (text: string) => {
    if (hintTimer.current) clearTimeout(hintTimer.current);
    setShortcutHint(text);
    hintTimer.current = setTimeout(() => setShortcutHint(null), HINT_VISIBLE_MS);
  };

  /** Single source of truth — the Expand button and Escape both route through here. */
  const applyPreviewExpanded = (next: boolean) => {
    setPreviewExpanded(next);

    if (next) {
      markHintSeen(HINT_SEEN_ENTER);
      if (hintSeen(HINT_SEEN_EXIT)) clearHint();
      else showHint('again to exit full screen');
    } else {
      markHintSeen(HINT_SEEN_EXIT);
      clearHint();
    }

    // Pull focus out of the preview iframe and onto the button. Key events fired
    // inside an iframe never reach this document, so without this the next
    // Escape is swallowed by the preview once the user has clicked into it.
    requestAnimationFrame(() => {
      document.getElementById(PREVIEW_EXPAND_BUTTON_ID)?.focus();
    });
  };

  const togglePreviewExpanded = useEffectEvent(() => {
    applyPreviewExpanded(!previewExpanded);
  });

  const offerEnterHint = useEffectEvent(() => {
    if (enterHintOffered.current) return;
    enterHintOffered.current = true;
    if (!hintSeen(HINT_SEEN_ENTER)) showHint('to expand the preview');
  });

  // Bound once; useEffectEvent keeps the handler reading current state without
  // detaching and reattaching the listener on every toggle.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // While the app is in real browser fullscreen, Escape belongs to the browser
      // for leaving it. Collapsing the preview at the same moment would make one
      // keypress do two things.
      if (document.fullscreenElement) return;
      // In an open dialog (editing a picture) Escape closes the dialog, nothing else.
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      event.preventDefault();
      togglePreviewExpanded();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  // Lock background scroll while expanded; restores on collapse and on unmount.
  useEffect(() => {
    if (!previewExpanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [previewExpanded]);

  useEffect(
    () => () => {
      if (hintTimer.current) clearTimeout(hintTimer.current);
    },
    [],
  );

  // Offer the shortcut once the first preview has actually rendered.
  useEffect(() => {
    if (!previewHtml) return;
    offerEnterHint();
  }, [previewHtml]);

  const handlePreviewFrameLoad = (frame: HTMLIFrameElement | null) => {
    if (!frame) return;
    try {
      const doc = frame.contentDocument;
      if (!doc?.documentElement) return;
      if (defaultPrinterType === 'DOT_MATRIX') fitDotMatrixPreview(doc);
      // Measured from the body, not the document: the document is never shorter than the
      // frame, so sizing the frame from it made the frame 8px taller on every resize, and
      // the resize observer below then ran without end.
      const body = doc.body;
      const bodyStyle = body ? doc.defaultView?.getComputedStyle(body) : null;
      const bodyMargins =
        (parseFloat(bodyStyle?.marginTop ?? '') || 0) +
        (parseFloat(bodyStyle?.marginBottom ?? '') || 0);
      const height = Math.max(
        body ? Math.ceil(body.scrollHeight + bodyMargins) : doc.documentElement.scrollHeight,
        ROLL_PREVIEW_WIDTH[defaultPrinterType] ? 320 : 480,
      );
      frame.style.height = `${height + 8}px`;
    } catch {
      // Sandbox / cross-origin — keep CSS fallback height
    }
  };

  // The paper changes width without the document reloading (Expand, a window
  // resize, the sidebar collapsing), so refit the dot-matrix text whenever it does.
  const previewFrameRef = useRef<HTMLIFrameElement | null>(null);
  useEffect(() => {
    const frame = previewFrameRef.current;
    if (!frame || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => handlePreviewFrameLoad(frame));
    observer.observe(frame);
    return () => observer.disconnect();
  }, [previewHtml]);

  const activeFields = editMode === 'REGULAR' ? regularFields : basicFields;
  const setActiveFields = editMode === 'REGULAR' ? setRegularFields : setBasicFields;

  const handleToggle = (key: keyof InvoiceFieldVisibility, checked: boolean) => {
    setActiveFields((prev) => (prev ? { ...prev, [key]: checked } : prev));
  };

  const handleSave = async () => {
    if (!regularFields || !basicFields) return;
    setSaving(true);
    try {
      const updated = await shopsApi.updateInvoiceSettings({
        defaultPrinterType,
        footerNote,
        regularFields,
        basicFields,
        ...brandingRequestPart(),
      });
      applySettings(updated);
      const printer =
        PRINTER_OPTIONS.find((o) => o.value === updated.defaultPrinterType)?.title ??
        updated.defaultPrinterType;
      notifySuccess(`Invoice settings saved · Default printer: ${printer}`);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to save invoice settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box className={surfaceChrome.invoiceSettingsCard}>
        <CenteredLoader label="Loading invoice settings…" />
      </Box>
    );
  }

  if (loadError || !regularFields || !basicFields || !activeFields) {
    return (
      <Box className={surfaceChrome.invoiceSettingsCard}>
        <Box className={surfaceChrome.invoiceSettingsHeader}>
          <Alert variant="danger">{loadError ?? 'Invoice settings unavailable'}</Alert>
        </Box>
      </Box>
    );
  }

  const groups = (['parties', 'money', 'columns', 'footer'] as const).map((group) => ({
    group,
    label: GROUP_LABELS[group],
    toggles: INVOICE_FIELD_TOGGLES.filter(
      (t) => t.group === group && (!t.verticalId || t.verticalId === shop?.verticalId),
    ),
  }));

  const modeLabel = editMode === 'REGULAR' ? 'Tax invoice' : 'Estimate / basic bill';
  const printerLabel =
    PRINTER_OPTIONS.find((o) => o.value === defaultPrinterType)?.title ?? defaultPrinterType;

  return (
    <Box className={surfaceChrome.invoiceSettingsCard}>
      <Box className={surfaceChrome.invoiceSettingsHeader}>
        <Box className={surfaceChrome.invoiceSettingsHeaderText}>
          <Text as="h2" className={surfaceChrome.invoiceSettingsTitle}>
            Invoice settings
          </Text>
          <Text as="p" className={surfaceChrome.invoiceSettingsSubtitle}>
            Choose the default printer, then tune Tax invoice and Estimate / basic bill templates
            separately. The estimate template is shared by Basic bills and Scan &amp; Sell estimates
            — tax prints only on Regular (GST) estimates. Preview updates live on the right.
          </Text>
        </Box>
        <Box className={surfaceChrome.invoiceSettingsHeaderActions}>
          <Box as="span" className={surfaceChrome.invoiceDefaultBadge}>
            Default printer
            <Text as="span" className={surfaceChrome.invoiceDefaultBadgeStrong}>
              {printerLabel}
            </Text>
          </Box>
          <Button type="button" variant="solid" onClick={() => void handleSave()} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </Box>
      </Box>

      <Box className={surfaceChrome.invoiceSettingsLayout}>
        <Box className={surfaceChrome.invoiceSettingsControls}>
          <Box className={surfaceChrome.invoiceSettingsBlock}>
            <Text as="p" className={surfaceChrome.profileSectionLabel}>
              Default printer
            </Text>
            <Box
              className={surfaceChrome.invoiceTemplateRow}
              role="radiogroup"
              aria-label="Default printer type"
            >
              {PRINTER_OPTIONS.map((option) => {
                const selected = defaultPrinterType === option.value;
                return (
                  <Button
                    key={option.value}
                    type="button"
                    variant="ghost"
                    role="radio"
                    aria-checked={selected}
                    disabled={saving}
                    className={cn(
                      surfaceChrome.invoiceTemplateChip,
                      selected && surfaceChrome.invoiceTemplateChipSelected,
                    )}
                    onClick={() => setDefaultPrinterType(option.value)}
                  >
                    <Box className={surfaceChrome.invoiceTemplateChipMeta}>
                      <Box as="span" className={surfaceChrome.invoiceTemplateChipIcon} aria-hidden>
                        <option.icon size={16} strokeWidth={2.1} />
                      </Box>
                      {selected ? (
                        <Text as="span" className={surfaceChrome.invoiceTemplateChipDefaultTag}>
                          Default
                        </Text>
                      ) : null}
                    </Box>
                    <Text as="span" className={surfaceChrome.invoiceTemplateChipTitle}>
                      {option.title}
                    </Text>
                    <Text as="span" className={surfaceChrome.invoiceTemplateChipDesc}>
                      {option.description}
                    </Text>
                  </Button>
                );
              })}
            </Box>
          </Box>

          {branding ? (
            <InvoiceBrandingCard
              branding={branding}
              disabled={saving}
              onChange={setBranding}
              onImageChange={handleBrandingImageChange}
            />
          ) : null}

          <Box className={surfaceChrome.invoiceTogglePanel}>
            <Box className={surfaceChrome.invoiceToggleGroup}>
              <Text as="p" className={surfaceChrome.profileSectionLabel}>
                Print button
              </Text>
              <Switch
                id="skip-print-options"
                className={surfaceChrome.invoiceToggleItem}
                label={
                  <>
                    Skip print options
                    <Text variant="caption" className={surfaceChrome.invoiceToggleHint}>
                      Prints the default layout. This device only; dot matrix still asks.
                    </Text>
                  </>
                }
                checked={skipPrintOptions}
                onChange={(e) => {
                  setSkipPrintOptions(e.target.checked);
                  setSkipOnThisDevice(e.target.checked);
                }}
              />
            </Box>
          </Box>

          <Box className={surfaceChrome.invoiceSettingsBlock}>
            <Text as="p" className={surfaceChrome.profileSectionLabel}>
              Configure fields for
            </Text>
            <Box className={surfaceChrome.invoiceModeSeg} role="tablist" aria-label="Invoice type">
              <Button
                type="button"
                size="sm"
                role="tab"
                aria-selected={editMode === 'REGULAR'}
                variant={editMode === 'REGULAR' ? 'solid' : 'ghost'}
                className={surfaceChrome.invoiceModeSegBtn}
                onClick={() => setEditMode('REGULAR')}
                disabled={saving}
              >
                Tax invoice
              </Button>
              <Button
                type="button"
                size="sm"
                role="tab"
                aria-selected={editMode === 'BASIC'}
                variant={editMode === 'BASIC' ? 'solid' : 'ghost'}
                className={surfaceChrome.invoiceModeSegBtn}
                onClick={() => setEditMode('BASIC')}
                disabled={saving}
              >
                Estimate / basic bill
              </Button>
            </Box>
            <Text
              as="p"
              variant="caption"
              color="secondary"
              className={surfaceChrome.invoiceToggleHint}
            >
              {MODE_HELP[editMode]}
            </Text>
          </Box>

          <Box className={surfaceChrome.invoiceTogglePanel}>
            {groups.map(({ group, label, toggles }) => (
              <Box key={group} className={surfaceChrome.invoiceToggleGroup}>
                <Text as="p" className={surfaceChrome.profileSectionLabel}>
                  {label}
                </Text>
                <Box className={surfaceChrome.invoiceToggleGrid}>
                  {toggles
                    .filter((toggle) => !toggle.parent)
                    .map((toggle) => {
                      const children = toggles.filter((child) => child.parent === toggle.key);
                      const isEstimateTaxToggle =
                        editMode === 'BASIC' && toggle.key === 'showTaxDetails';
                      if (children.length === 0) {
                        return (
                          <Switch
                            key={toggle.key}
                            id={`invoice-toggle-${toggle.key}`}
                            className={surfaceChrome.invoiceToggleItem}
                            label={
                              isEstimateTaxToggle ? (
                                <>
                                  {toggle.label}
                                  <Text
                                    variant="caption"
                                    className={surfaceChrome.invoiceToggleHint}
                                  >
                                    Auto for Regular estimates; always off on Basic bills
                                  </Text>
                                </>
                              ) : (
                                toggle.label
                              )
                            }
                            checked={
                              isEstimateTaxToggle ? false : Boolean(activeFields[toggle.key])
                            }
                            disabled={saving || isEstimateTaxToggle}
                            onChange={(e) => handleToggle(toggle.key, e.target.checked)}
                          />
                        );
                      }
                      const parentOn = Boolean(activeFields[toggle.key]);
                      return (
                        <Fragment key={toggle.key}>
                          <Switch
                            id={`invoice-toggle-${toggle.key}`}
                            className={surfaceChrome.invoiceToggleItemParent}
                            label={toggle.label}
                            checked={parentOn}
                            disabled={saving}
                            onChange={(e) => handleToggle(toggle.key, e.target.checked)}
                          />
                          <Box className={surfaceChrome.invoiceToggleNested}>
                            {children.map((child) => {
                              const missingShopValue = !shopFieldPresent(shop, child.shopValueKey);
                              const disabled = saving || !parentOn || missingShopValue;
                              return (
                                <Switch
                                  key={child.key}
                                  id={`invoice-toggle-${child.key}`}
                                  className={surfaceChrome.invoiceToggleItem}
                                  label={
                                    missingShopValue ? (
                                      <>
                                        {child.label}
                                        <Text
                                          variant="caption"
                                          className={surfaceChrome.invoiceToggleHint}
                                        >
                                          Not set on this shop
                                        </Text>
                                      </>
                                    ) : (
                                      child.label
                                    )
                                  }
                                  checked={Boolean(activeFields[child.key])}
                                  disabled={disabled}
                                  onChange={(e) => handleToggle(child.key, e.target.checked)}
                                />
                              );
                            })}
                          </Box>
                        </Fragment>
                      );
                    })}
                </Box>
              </Box>
            ))}
          </Box>

          <FormField label="Footer note" htmlFor="invoice-footer-note">
            <Textarea
              id="invoice-footer-note"
              value={footerNote}
              disabled={saving}
              rows={2}
              placeholder="Optional note at the bottom of the invoice"
              onChange={(e) => {
                setFooterNote(e.target.value);
              }}
            />
          </FormField>

          <Box className={surfaceChrome.invoiceSettingsFooterBar}>
            <Text variant="caption" color="secondary">
              Changes apply to new prints after you save.
            </Text>
            <Button
              type="button"
              variant="solid"
              onClick={() => void handleSave()}
              disabled={saving}
            >
              {saving ? 'Saving…' : 'Save settings'}
            </Button>
          </Box>
        </Box>

        <Box
          className={cn(
            surfaceChrome.invoiceSettingsPreview,
            previewExpanded && surfaceChrome.invoiceSettingsPreviewExpanded,
          )}
        >
          <Box className={surfaceChrome.invoiceSettingsPreviewToolbar}>
            <Stack gap="sm">
              <Text as="p" className={surfaceChrome.profileSectionLabel}>
                Live preview
              </Text>
              <Text variant="caption" color="secondary">
                {modeLabel} · {printerLabel}
              </Text>
            </Stack>
            <Inline gap="sm" align="center">
              {previewLoading ? (
                <Inline gap="sm" align="center">
                  <Spinner size="sm" />
                  <Text variant="caption" color="secondary">
                    Updating…
                  </Text>
                </Inline>
              ) : null}
              <Button
                id={PREVIEW_EXPAND_BUTTON_ID}
                type="button"
                variant="ghost"
                size="sm"
                aria-pressed={previewExpanded}
                leftIcon={previewExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                onClick={() => applyPreviewExpanded(!previewExpanded)}
              >
                {previewExpanded ? 'Exit full screen' : 'Expand'}
              </Button>
            </Inline>
          </Box>

          {previewError ? <Alert variant="danger">{previewError}</Alert> : null}

          <Box className={surfaceChrome.invoicePreviewStage}>
            {previewHtml ? (
              <Box className={paperClassForPrinter(defaultPrinterType)}>
                <iframe
                  ref={previewFrameRef}
                  title="Invoice preview"
                  srcDoc={previewHtml}
                  sandbox="allow-same-origin"
                  className={surfaceChrome.invoicePreviewFrame}
                  onLoad={(e) => handlePreviewFrameLoad(e.currentTarget)}
                />
                {previewLoading ? (
                  <Box className={surfaceChrome.invoicePreviewBusy} aria-hidden>
                    <Spinner size="sm" />
                    <Text variant="caption" color="secondary">
                      Updating…
                    </Text>
                  </Box>
                ) : null}
              </Box>
            ) : (
              <CenteredLoader label="Generating preview…" />
            )}
          </Box>

          <Text
            as="p"
            variant="caption"
            color="secondary"
            className={surfaceChrome.invoicePreviewHint}
          >
            {defaultPrinterType === 'THERMAL_3INCH'
              ? 'Shown as a 3-inch receipt strip — same layout as thermal prints.'
              : defaultPrinterType === 'THERMAL_2INCH'
              ? 'Shown as a 2-inch receipt strip — same layout as thermal prints.'
              : defaultPrinterType === 'DOT_MATRIX'
              ? '8×12 in printable area (80-column head). 10×12 paper will still show tractor margins — print the .txt, not this PDF, on the printer.'
              : 'Shown as print-sized paper — same template as checkout PDFs.'}
          </Text>

          {/* Always mounted so it can transition both in and out; inert while hidden. */}
          <Box
            role="status"
            aria-live="polite"
            className={cn(
              surfaceChrome.invoicePreviewShortcut,
              shortcutHint && surfaceChrome.invoicePreviewShortcutVisible,
            )}
          >
            {shortcutHint ? (
              <>
                Press <kbd>Esc</kbd> {shortcutHint}
              </>
            ) : null}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
