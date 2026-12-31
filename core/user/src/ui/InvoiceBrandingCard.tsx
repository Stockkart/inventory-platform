import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ImageOff, Upload } from 'lucide-react';
import { useNotify } from '@inventory-platform/session';
import {
  Box,
  Button,
  FileDropzoneContainer,
  ImageCropper,
  Input,
  Modal,
  SegmentedControl,
  Spinner,
  Switch,
  Text,
  cn,
  fileDropzone,
  surfaceChrome,
  type SegmentedOption,
} from '@inventory-platform/ui-kit';
import { shopsApi } from '../api/shops.api';
import {
  INVOICE_BRANDING_ACCEPT,
  INVOICE_BRANDING_MAX_BYTES,
  invoiceBrandingFileProblem,
  type InvoiceBranding,
  type InvoiceBrandingImageInfo,
  type InvoiceBrandingKind,
  type InvoiceBrandingSize,
  type InvoiceLogoPosition,
  type InvoiceSettingsResponse,
  type InvoiceWatermarkFade,
  type InvoiceWatermarkPlacement,
} from '@inventory-platform/user/types';
import { useInvoiceBrandingThumbnail } from './useInvoiceBrandingThumbnail';

const KIND_TEXT: Record<InvoiceBrandingKind, { name: string; help: string }> = {
  logo: { name: 'Logo', help: 'Shown at the top of the bill.' },
  signature: {
    name: 'Signature',
    help: 'Shown above Authorised Signatory. A PNG with a clear background looks best.',
  },
  watermark: { name: 'Watermark', help: 'Printed faintly behind the items on every page.' },
};

const POSITION_OPTIONS: readonly SegmentedOption<InvoiceLogoPosition>[] = [
  { value: 'LEFT', label: 'Left' },
  { value: 'CENTER', label: 'Centre' },
  { value: 'RIGHT', label: 'Right' },
];

const SIZE_OPTIONS: readonly SegmentedOption<InvoiceBrandingSize>[] = [
  { value: 'SMALL', label: 'Small' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LARGE', label: 'Large' },
];

const PLACEMENT_OPTIONS: readonly SegmentedOption<InvoiceWatermarkPlacement>[] = [
  { value: 'CENTER', label: 'Centre' },
  { value: 'DIAGONAL', label: 'Diagonal' },
];

const FADE_OPTIONS: readonly SegmentedOption<InvoiceWatermarkFade>[] = [
  { value: 'LIGHT', label: 'Light' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'STRONG', label: 'Strong' },
];

interface InvoiceBrandingChoiceProps<T extends string> {
  label: string;
  /** Spoken name, e.g. "Logo position"; the visible label alone repeats across images. */
  ariaLabel: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  disabled: boolean;
  onChange: (value: T) => void;
}

function InvoiceBrandingChoice<T extends string>({
  label,
  ariaLabel,
  value,
  options,
  disabled,
  onChange,
}: InvoiceBrandingChoiceProps<T>) {
  return (
    <Box className={surfaceChrome.invoiceBrandingChoice}>
      <Text as="span" className={surfaceChrome.invoiceBrandingChoiceLabel}>
        {label}
      </Text>
      <SegmentedControl
        size="sm"
        aria-label={ariaLabel}
        value={value}
        options={options}
        disabled={disabled}
        onChange={onChange}
      />
    </Box>
  );
}

interface InvoiceBrandingBlockProps {
  kind: InvoiceBrandingKind;
  image: InvoiceBrandingImageInfo & { enabled: boolean };
  canEdit: boolean;
  /** True while the section is saving. */
  disabled: boolean;
  forPayslips: boolean;
  onEnabledChange: (enabled: boolean) => void;
  onImageChange: (kind: InvoiceBrandingKind, settings: InvoiceSettingsResponse) => void;
  /** The preset choices, shown once an image is stored. `locked` means they cannot be changed. */
  renderChoices: (locked: boolean) => ReactNode;
}

/** One image: upload area when nothing is stored, otherwise thumbnail, switch and choices. */
function InvoiceBrandingBlock({
  kind,
  image,
  canEdit,
  disabled,
  forPayslips,
  onEnabledChange,
  onImageChange,
  renderChoices,
}: InvoiceBrandingBlockProps) {
  const { error: notifyError } = useNotify;
  const { name } = KIND_TEXT[kind];
  const help =
    forPayslips && kind === 'logo' ? 'Shown at the top of the payslip.' : KIND_TEXT[kind].help;
  const lowerName = name.toLowerCase();
  const nameId = `invoice-branding-${kind}-name`;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null);
  // A picked file, open in the edit dialog; nothing is sent until "Use picture".
  const [picked, setPicked] = useState<File | null>(null);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  // Counts uploads so a replacement saved within the same second still refetches the thumbnail.
  const [uploadCount, setUploadCount] = useState(0);

  const thumbnail = useInvoiceBrandingThumbnail(
    kind,
    image.present ? `${image.updatedAt ?? ''}#${uploadCount}` : null,
  );

  const locked = disabled || !canEdit || busy !== null;

  /** A file was chosen or dropped: checked here, then opened in the edit dialog. */
  const pick = (file: File) => {
    const problem = invoiceBrandingFileProblem(file);
    if (problem) {
      notifyError(problem);
      return;
    }
    setPicked(file);
  };

  const upload = async (file: File) => {
    setBusy('upload');
    try {
      const settings = await shopsApi.uploadInvoiceBrandingImage(kind, file);
      setUploadCount((count) => count + 1);
      setPicked(null);
      onImageChange(kind, settings);
    } catch (err) {
      // the dialog stays open, so the upload can be tried again
      notifyError(err instanceof Error ? err.message : `Could not upload the ${lowerName}`);
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setConfirmingRemove(false);
    setBusy('remove');
    try {
      const settings = await shopsApi.deleteInvoiceBrandingImage(kind);
      onImageChange(kind, settings);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : `Could not remove the ${lowerName}`);
    } finally {
      setBusy(null);
    }
  };

  const openFilePicker = () => fileInputRef.current?.click();

  return (
    <Box
      role="group"
      aria-labelledby={nameId}
      aria-busy={busy !== null || undefined}
      className={surfaceChrome.invoiceBrandingBlock}
    >
      <Box className={surfaceChrome.invoiceBrandingBlockText}>
        <Text as="p" id={nameId} className={surfaceChrome.invoiceBrandingBlockName}>
          {name}
        </Text>
        <Text as="p" variant="caption" color="secondary">
          {help}
        </Text>
      </Box>

      {canEdit ? (
        <Input
          ref={fileInputRef}
          type="file"
          accept={INVOICE_BRANDING_ACCEPT}
          aria-label={`${name} image`}
          className={fileDropzone.fileInput}
          disabled={locked}
          onChange={(e) => {
            const file = e.target.files?.[0];
            // Cleared so choosing the same file again (after a refusal) still fires a change.
            e.target.value = '';
            if (file) pick(file);
          }}
        />
      ) : null}

      {/* Not closed by a click outside: a corner dragged past the dialog's edge would count as one. */}
      <Modal
        open={picked !== null}
        size="md"
        closeOnBackdrop={false}
        onClose={busy === 'upload' ? undefined : () => setPicked(null)}
      >
        <Modal.Header title={`Edit ${lowerName}`} />
        <Modal.Body>
          {picked ? (
            <ImageCropper
              file={picked}
              label={lowerName}
              maxBytes={INVOICE_BRANDING_MAX_BYTES}
              busy={busy === 'upload'}
              onConfirm={(file) => void upload(file)}
              onCancel={() => setPicked(null)}
            />
          ) : null}
        </Modal.Body>
      </Modal>

      {image.present ? (
        <>
          <Box className={surfaceChrome.invoiceBrandingRow}>
            <Box className={surfaceChrome.invoiceBrandingThumb}>
              {thumbnail.url ? (
                <img
                  src={thumbnail.url}
                  alt={`Your ${lowerName}`}
                  className={surfaceChrome.invoiceBrandingThumbImage}
                />
              ) : thumbnail.status === 'failed' ? (
                <Box as="span" role="img" aria-label="Picture could not be shown">
                  <ImageOff size={20} aria-hidden />
                </Box>
              ) : (
                <Spinner size="sm" />
              )}
            </Box>
            <Box className={surfaceChrome.invoiceBrandingRowMain}>
              <Switch
                id={`invoice-branding-${kind}-enabled`}
                className={surfaceChrome.invoiceToggleItem}
                label={forPayslips ? 'Show on payslips' : 'Show on bills'}
                checked={image.enabled}
                disabled={locked}
                onChange={(e) => onEnabledChange(e.target.checked)}
              />
              {canEdit && confirmingRemove ? (
                <Box className={surfaceChrome.invoiceBrandingActions}>
                  <Text variant="caption">Remove this {lowerName}?</Text>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={locked}
                    onClick={() => void remove()}
                  >
                    Yes, remove
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirmingRemove(false)}>
                    Keep
                  </Button>
                </Box>
              ) : null}
              {canEdit && !confirmingRemove ? (
                <Box className={surfaceChrome.invoiceBrandingActions}>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`Replace ${lowerName}`}
                    disabled={locked}
                    onClick={openFilePicker}
                  >
                    Replace
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Remove ${lowerName}`}
                    disabled={locked}
                    onClick={() => setConfirmingRemove(true)}
                  >
                    Remove
                  </Button>
                </Box>
              ) : null}
            </Box>
          </Box>
          {renderChoices(locked)}
        </>
      ) : null}

      {!image.present && canEdit ? (
        <FileDropzoneContainer
          className={cn(
            surfaceChrome.invoiceBrandingDrop,
            dragOver && surfaceChrome.invoiceBrandingDropActive,
          )}
          onDragOver={(e) => {
            if (locked) return;
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            if (locked) return;
            e.preventDefault();
            setDragOver(false);
            const file = e.dataTransfer.files[0];
            if (file) pick(file);
          }}
        >
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Upload size={14} aria-hidden />}
            disabled={locked}
            onClick={openFilePicker}
          >
            Upload {lowerName}
          </Button>
          <Text variant="caption" color="secondary">
            PNG or JPEG, up to 2 MB
          </Text>
        </FileDropzoneContainer>
      ) : null}

      {!image.present && !canEdit ? (
        <Text as="p" variant="caption" color="secondary">
          Not added yet.
        </Text>
      ) : null}

      {busy ? (
        <Box role="status" className={surfaceChrome.invoiceBrandingBusy}>
          <Spinner size="sm" />
          <Text variant="caption" color="secondary">
            {busy === 'upload' ? 'Uploading…' : 'Removing…'}
          </Text>
        </Box>
      ) : null}
    </Box>
  );
}

export interface InvoiceBrandingCardProps {
  branding: InvoiceBranding;
  /** True while the section is saving: nothing in the card can be changed. */
  disabled?: boolean;
  /** An HR-only shop: the pictures are for payslips, which print no watermark. */
  forPayslips?: boolean;
  /** A switch or a choice changed. Saved by the section's Save, like its other fields. */
  onChange: (next: InvoiceBranding) => void;
  /** An image was uploaded or removed; `settings` is the server's answer. */
  onImageChange: (kind: InvoiceBrandingKind, settings: InvoiceSettingsResponse) => void;
}

/**
 * Profile → Invoice: the logo, signature and watermark printed on bills. Uploading and removing
 * an image happen at once; the switches and choices are part of the section's form.
 */
export function InvoiceBrandingCard({
  branding,
  disabled = false,
  forPayslips = false,
  onChange,
  onImageChange,
}: InvoiceBrandingCardProps) {
  const { canEdit, logo, signature, watermark } = branding;

  return (
    <Box
      as="section"
      aria-labelledby="invoice-branding-title"
      className={surfaceChrome.invoiceBrandingCard}
    >
      <Box className={surfaceChrome.invoiceBrandingHeader}>
        <Text as="h3" id="invoice-branding-title" className={surfaceChrome.invoiceBrandingTitle}>
          {forPayslips ? 'Logo and signature' : 'Logo, signature and watermark'}
        </Text>
        <Text as="p" variant="caption" color="secondary">
          {forPayslips
            ? 'For payslips. Also switch them on in HR → Payroll → Payslip.'
            : 'Printed on A4 bills, estimates and credit notes. Thermal receipts show the logo only. Dot matrix prints text only.'}
        </Text>
        {!canEdit ? (
          <Text as="p" variant="caption" color="secondary">
            Only the owner or a manager can change these.
          </Text>
        ) : null}
      </Box>

      <InvoiceBrandingBlock
        kind="logo"
        image={logo}
        canEdit={canEdit}
        disabled={disabled}
        forPayslips={forPayslips}
        onEnabledChange={(enabled) => onChange({ ...branding, logo: { ...logo, enabled } })}
        onImageChange={onImageChange}
        renderChoices={(locked) => (
          <>
            <InvoiceBrandingChoice
              label="Position"
              ariaLabel="Logo position"
              value={logo.position}
              options={POSITION_OPTIONS}
              disabled={locked}
              onChange={(position) => onChange({ ...branding, logo: { ...logo, position } })}
            />
            <InvoiceBrandingChoice
              label="Size"
              ariaLabel="Logo size"
              value={logo.size}
              options={SIZE_OPTIONS}
              disabled={locked}
              onChange={(size) => onChange({ ...branding, logo: { ...logo, size } })}
            />
          </>
        )}
      />

      <InvoiceBrandingBlock
        kind="signature"
        image={signature}
        canEdit={canEdit}
        disabled={disabled}
        forPayslips={forPayslips}
        onEnabledChange={(enabled) =>
          onChange({ ...branding, signature: { ...signature, enabled } })
        }
        onImageChange={onImageChange}
        renderChoices={(locked) => (
          <InvoiceBrandingChoice
            label="Size"
            ariaLabel="Signature size"
            value={signature.size}
            options={SIZE_OPTIONS}
            disabled={locked}
            onChange={(size) => onChange({ ...branding, signature: { ...signature, size } })}
          />
        )}
      />

      {forPayslips ? null : (
        <InvoiceBrandingBlock
          kind="watermark"
          image={watermark}
          canEdit={canEdit}
          disabled={disabled}
          forPayslips={forPayslips}
          onEnabledChange={(enabled) =>
            onChange({ ...branding, watermark: { ...watermark, enabled } })
          }
          onImageChange={onImageChange}
          renderChoices={(locked) => (
            <>
              <InvoiceBrandingChoice
                label="Placement"
                ariaLabel="Watermark placement"
                value={watermark.placement}
                options={PLACEMENT_OPTIONS}
                disabled={locked}
                onChange={(placement) =>
                  onChange({ ...branding, watermark: { ...watermark, placement } })
                }
              />
              <InvoiceBrandingChoice
                label="Fade"
                ariaLabel="Watermark fade"
                value={watermark.fade}
                options={FADE_OPTIONS}
                disabled={locked}
                onChange={(fade) => onChange({ ...branding, watermark: { ...watermark, fade } })}
              />
            </>
          )}
        />
      )}
    </Box>
  );
}
