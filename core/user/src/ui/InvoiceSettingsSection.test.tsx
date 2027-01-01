import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ApiError } from '@inventory-platform/api-client';
import {
  INVOICE_FIELD_TOGGLES,
  type InvoiceBranding,
  type InvoiceFieldVisibility,
  type InvoiceSettingsResponse,
  type PreviewInvoiceSettingsDto,
  type UpdateInvoiceSettingsDto,
} from '@inventory-platform/user/types';
import { InvoiceSettingsSection } from './InvoiceSettingsSection';

// ---- Mocks ------------------------------------------------------------------------------------

const api = vi.hoisted(() => ({
  getInvoiceSettings: vi.fn(),
  getActiveShop: vi.fn(),
  updateInvoiceSettings: vi.fn(),
  previewInvoiceSettings: vi.fn(),
  uploadInvoiceBrandingImage: vi.fn(),
  deleteInvoiceBrandingImage: vi.fn(),
  getInvoiceBrandingImage: vi.fn(),
}));
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../api/shops.api', () => ({ shopsApi: api }));
vi.mock('@inventory-platform/session', () => ({
  useNotify: notify,
  getSkipPrintOptions: () => false,
  setSkipPrintOptions: vi.fn(),
}));
// The trimming step itself is tested in ui-kit; here it is two buttons around the picked file.
vi.mock('@inventory-platform/ui-kit', async (original) => {
  const kit = await original<typeof import('@inventory-platform/ui-kit')>();
  return {
    ...kit,
    ImageCropper: ({
      file,
      label,
      busy,
      onConfirm,
      onCancel,
    }: {
      file: File;
      label: string;
      busy?: boolean;
      onConfirm: (file: File) => void;
      onCancel: () => void;
    }) => (
      <kit.Box as="section" aria-label={`Trim the ${label}`}>
        <kit.Button disabled={busy} onClick={() => onConfirm(file)}>
          Use picture
        </kit.Button>
        <kit.Button disabled={busy} onClick={onCancel}>
          Cancel
        </kit.Button>
      </kit.Box>
    ),
  };
});

// ---- Fixtures ---------------------------------------------------------------------------------

const FIELDS = Object.fromEntries(
  INVOICE_FIELD_TOGGLES.map((toggle) => [toggle.key, true]),
) as unknown as InvoiceFieldVisibility;

const EMPTY_IMAGE = { present: false, width: null, height: null, bytes: null, updatedAt: null };
const STORED_IMAGE = {
  present: true,
  width: 600,
  height: 240,
  bytes: 41234,
  updatedAt: '2026-12-10T10:00:00Z',
};

const NO_IMAGES: InvoiceBranding = {
  canEdit: true,
  logo: { ...EMPTY_IMAGE, enabled: false, position: 'LEFT', size: 'MEDIUM' },
  signature: { ...EMPTY_IMAGE, enabled: false, size: 'MEDIUM' },
  watermark: { ...EMPTY_IMAGE, enabled: false, placement: 'CENTER', fade: 'LIGHT' },
};

const WITH_LOGO: InvoiceBranding = {
  ...NO_IMAGES,
  logo: { ...STORED_IMAGE, enabled: true, position: 'LEFT', size: 'MEDIUM' },
};

const ALL_IMAGES: InvoiceBranding = {
  canEdit: true,
  logo: { ...STORED_IMAGE, enabled: true, position: 'RIGHT', size: 'LARGE' },
  signature: { ...STORED_IMAGE, enabled: true, size: 'SMALL' },
  watermark: { ...STORED_IMAGE, enabled: false, placement: 'DIAGONAL', fade: 'STRONG' },
};

function settings(branding?: InvoiceBranding): InvoiceSettingsResponse {
  return {
    shopId: 'shop-1',
    defaultPrinterType: 'NORMAL',
    footerNote: 'Thank you',
    regularFields: FIELDS,
    basicFields: FIELDS,
    ...(branding ? { branding } : {}),
  };
}

function imageFile(name: string, type: string, bytes = 8): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

const TITLE = 'Logo, signature and watermark';

/** Renders the section and waits until the settings have loaded. */
async function mount(branding?: InvoiceBranding) {
  api.getInvoiceSettings.mockResolvedValue(settings(branding));
  const view = render(<InvoiceSettingsSection />);
  await screen.findByRole('heading', { name: 'Invoice settings' });
  return view;
}

const block = (name: 'Logo' | 'Signature' | 'Watermark') => screen.getByRole('group', { name });

const lastPreviewRequest = () =>
  api.previewInvoiceSettings.mock.lastCall?.[0] as PreviewInvoiceSettingsDto | undefined;

/** The preview request is debounced, so give it longer than the default wait. */
const PREVIEW_WAIT = { timeout: 4000 };

const previewRequested = (times: number) =>
  waitFor(() => expect(api.previewInvoiceSettings).toHaveBeenCalledTimes(times), PREVIEW_WAIT);

const createObjectURL = vi.fn();
const revokeObjectURL = vi.fn();
const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset());
  notify.success.mockReset();
  notify.error.mockReset();
  api.getActiveShop.mockResolvedValue({ name: 'Asha Medicals' });
  api.previewInvoiceSettings.mockResolvedValue('<html><body>Preview</body></html>');
  api.getInvoiceBrandingImage.mockImplementation(async () => new Blob(['image']));

  // jsdom has no object URLs.
  let made = 0;
  createObjectURL.mockReset().mockImplementation(() => `blob:image-${++made}`);
  revokeObjectURL.mockReset();
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = revokeObjectURL;
});

afterEach(() => {
  cleanup();
  URL.createObjectURL = originalCreateObjectURL;
  URL.revokeObjectURL = originalRevokeObjectURL;
});

// ---- Tests ------------------------------------------------------------------------------------

describe('<InvoiceSettingsSection> printer', () => {
  it('previews and saves the 2-inch roll', async () => {
    api.updateInvoiceSettings.mockResolvedValue({
      ...settings(),
      defaultPrinterType: 'THERMAL_2INCH',
    });
    await mount();
    fireEvent.click(screen.getByRole('radio', { name: /2-inch/ }));
    await waitFor(
      () => expect(lastPreviewRequest()?.previewPrinterType).toBe('THERMAL_2INCH'),
      PREVIEW_WAIT,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(api.updateInvoiceSettings).toHaveBeenCalledWith(
        expect.objectContaining({ defaultPrinterType: 'THERMAL_2INCH' }),
      ),
    );
  });
});

describe('<InvoiceSettingsSection> logo, signature and watermark', () => {
  it('leaves the card out when the server does not offer it', async () => {
    await mount();
    expect(screen.queryByText(TITLE)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Upload logo' })).toBeNull();
  });

  it('shows three upload areas when nothing is uploaded yet', async () => {
    await mount(NO_IMAGES);

    expect(screen.getByRole('heading', { name: TITLE })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Printed on A4 bills, estimates and credit notes. Thermal receipts show the logo only. Dot matrix prints text only.',
      ),
    ).toBeInTheDocument();
    expect(within(block('Logo')).getByText('Shown at the top of the bill.')).toBeInTheDocument();
    expect(
      within(block('Signature')).getByText(
        'Shown above Authorised Signatory. A PNG with a clear background looks best.',
      ),
    ).toBeInTheDocument();
    expect(
      within(block('Watermark')).getByText('Printed faintly behind the items on every page.'),
    ).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Upload logo' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload signature' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload watermark' })).toBeInTheDocument();
    expect(screen.getAllByText('PNG or JPEG, up to 2 MB')).toHaveLength(3);
    expect(screen.getByLabelText('Logo image')).toHaveAttribute('accept', 'image/png,image/jpeg');

    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByRole('checkbox', { name: 'Show on bills' })).toBeNull();
    expect(api.getInvoiceBrandingImage).not.toHaveBeenCalled();
  });

  it('uploads a picked file, then shows the thumbnail and choices and refreshes the preview', async () => {
    await mount(NO_IMAGES);
    await previewRequested(1);
    api.uploadInvoiceBrandingImage.mockResolvedValue(settings(WITH_LOGO));

    const file = imageFile('logo.png', 'image/png');
    fireEvent.change(screen.getByLabelText('Logo image'), { target: { files: [file] } });

    // Nothing is sent until the picture has been looked at, in a dialog over the page.
    const dialog = within(screen.getByRole('dialog', { name: 'Edit logo' }));
    expect(dialog.getByRole('region', { name: 'Trim the logo' })).toBeInTheDocument();
    expect(api.uploadInvoiceBrandingImage).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole('button', { name: 'Use picture' }));

    await waitFor(() =>
      expect(api.uploadInvoiceBrandingImage).toHaveBeenCalledExactlyOnceWith('logo', file),
    );
    const thumbnail = await within(block('Logo')).findByRole('img', { name: 'Your logo' });
    expect(thumbnail).toHaveAttribute('src', 'blob:image-1');
    expect(api.getInvoiceBrandingImage).toHaveBeenCalledExactlyOnceWith('logo');

    const logo = within(block('Logo'));
    expect(logo.getByRole('checkbox', { name: 'Show on bills' })).toBeChecked();
    expect(logo.getByRole('group', { name: 'Logo position' })).toBeInTheDocument();
    expect(logo.getByRole('group', { name: 'Logo size' })).toBeInTheDocument();
    expect(logo.getByRole('button', { name: 'Left' })).toHaveAttribute('aria-pressed', 'true');
    expect(logo.getByRole('button', { name: 'Replace logo' })).toBeInTheDocument();
    expect(logo.queryByRole('button', { name: 'Upload logo' })).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    // The other two are untouched.
    expect(screen.getByRole('button', { name: 'Upload signature' })).toBeInTheDocument();

    await previewRequested(2);
    expect(notify.error).not.toHaveBeenCalled();
  });

  it('shows a busy state on that image while the upload runs', async () => {
    await mount(NO_IMAGES);
    let finish: (value: InvoiceSettingsResponse) => void = () => undefined;
    api.uploadInvoiceBrandingImage.mockReturnValue(
      new Promise<InvoiceSettingsResponse>((resolve) => {
        finish = resolve;
      }),
    );

    fireEvent.change(screen.getByLabelText('Logo image'), {
      target: { files: [imageFile('logo.jpg', 'image/jpeg')] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Use picture' }));

    expect(await within(block('Logo')).findByText('Uploading…')).toBeInTheDocument();
    expect(block('Logo')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Use picture' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Upload signature' })).toBeEnabled();

    finish(settings(WITH_LOGO));
    await within(block('Logo')).findByRole('img', { name: 'Your logo' });
    expect(screen.queryByText('Uploading…')).toBeNull();
  });

  it('refuses a file that is not a PNG or JPEG without calling the server', async () => {
    await mount(NO_IMAGES);

    fireEvent.change(screen.getByLabelText('Signature image'), {
      target: { files: [imageFile('sign.gif', 'image/gif')] },
    });

    expect(notify.error).toHaveBeenCalledExactlyOnceWith('Image must be a PNG or JPEG');
    expect(api.uploadInvoiceBrandingImage).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Upload signature' })).toBeEnabled();
  });

  it('refuses a file over 2 MB without calling the server', async () => {
    await mount(NO_IMAGES);

    fireEvent.change(screen.getByLabelText('Watermark image'), {
      target: { files: [imageFile('big.png', 'image/png', 2 * 1024 * 1024 + 1)] },
    });

    expect(notify.error).toHaveBeenCalledExactlyOnceWith('Image must be at most 2 MB');
    expect(api.uploadInvoiceBrandingImage).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes the dialog on Cancel, on the close button and on Esc, without calling the server', async () => {
    await mount(NO_IMAGES);
    const pick = () =>
      fireEvent.change(screen.getByLabelText('Signature image'), {
        target: { files: [imageFile('sign.png', 'image/png')] },
      });

    pick();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    pick();
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    pick();
    expect(screen.getByRole('dialog', { name: 'Edit signature' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    expect(screen.getByRole('button', { name: 'Upload signature' })).toBeEnabled();
    expect(api.uploadInvoiceBrandingImage).not.toHaveBeenCalled();
  });

  it('does not close the dialog on a click outside it', async () => {
    await mount(NO_IMAGES);
    fireEvent.change(screen.getByLabelText('Logo image'), {
      target: { files: [imageFile('logo.png', 'image/png')] },
    });

    fireEvent.click(screen.getByRole('dialog').parentElement as HTMLElement);

    expect(screen.getByRole('dialog', { name: 'Edit logo' })).toBeInTheDocument();
  });

  it('Esc in the dialog closes it and leaves the preview as it was', async () => {
    await mount(NO_IMAGES);
    fireEvent.change(screen.getByLabelText('Logo image'), {
      target: { files: [imageFile('logo.png', 'image/png')] },
    });

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).toBeNull();
    // the page's own Esc shortcut (expand the preview) did not fire as well
    expect(screen.getByRole('button', { name: /Expand/ })).toBeInTheDocument();
  });

  it('keeps the current picture on the page while a replacement is edited, and on Cancel', async () => {
    await mount(WITH_LOGO);
    const logo = within(block('Logo'));
    await logo.findByRole('img', { name: 'Your logo' });

    fireEvent.change(screen.getByLabelText('Logo image'), {
      target: { files: [imageFile('new-logo.png', 'image/png')] },
    });

    expect(screen.getByRole('dialog', { name: 'Edit logo' })).toBeInTheDocument();
    expect(logo.getByRole('img', { name: 'Your logo' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(logo.getByRole('button', { name: 'Replace logo' })).toBeEnabled();
    expect(api.uploadInvoiceBrandingImage).not.toHaveBeenCalled();
  });

  it('removes an image only after the second, confirming click', async () => {
    await mount(WITH_LOGO);
    await previewRequested(1);
    api.deleteInvoiceBrandingImage.mockResolvedValue(settings(NO_IMAGES));
    const logo = within(block('Logo'));

    fireEvent.click(logo.getByRole('button', { name: 'Remove logo' }));
    expect(logo.getByText('Remove this logo?')).toBeInTheDocument();
    expect(api.deleteInvoiceBrandingImage).not.toHaveBeenCalled();

    // "Keep" backs out.
    fireEvent.click(logo.getByRole('button', { name: 'Keep' }));
    expect(logo.queryByText('Remove this logo?')).toBeNull();
    expect(api.deleteInvoiceBrandingImage).not.toHaveBeenCalled();

    fireEvent.click(logo.getByRole('button', { name: 'Remove logo' }));
    fireEvent.click(logo.getByRole('button', { name: 'Yes, remove' }));

    await waitFor(() =>
      expect(api.deleteInvoiceBrandingImage).toHaveBeenCalledExactlyOnceWith('logo'),
    );
    expect(await screen.findByRole('button', { name: 'Upload logo' })).toBeInTheDocument();
    expect(logo.queryByRole('img')).toBeNull();
    await previewRequested(2);
  });

  it('sends a changed choice in the next preview request and in the save request', async () => {
    await mount(WITH_LOGO);
    await previewRequested(1);
    expect(lastPreviewRequest()?.branding?.logo).toEqual({
      enabled: true,
      position: 'LEFT',
      size: 'MEDIUM',
    });
    const logo = within(block('Logo'));

    fireEvent.click(logo.getByRole('button', { name: 'Centre' }));
    fireEvent.click(logo.getByRole('button', { name: 'Large' }));
    fireEvent.click(logo.getByRole('checkbox', { name: 'Show on bills' }));
    expect(logo.getByRole('button', { name: 'Centre' })).toHaveAttribute('aria-pressed', 'true');

    const changed = { enabled: false, position: 'CENTER', size: 'LARGE' };
    await waitFor(
      () => expect(lastPreviewRequest()?.branding?.logo).toEqual(changed),
      PREVIEW_WAIT,
    );
    // Nothing is saved until Save.
    expect(api.updateInvoiceSettings).not.toHaveBeenCalled();

    api.updateInvoiceSettings.mockResolvedValue(
      settings({ ...WITH_LOGO, logo: { ...WITH_LOGO.logo, ...changed } } as InvoiceBranding),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));

    await waitFor(() => expect(api.updateInvoiceSettings).toHaveBeenCalledTimes(1));
    const saved = api.updateInvoiceSettings.mock.calls[0][0] as UpdateInvoiceSettingsDto;
    expect(saved.branding).toEqual({
      logo: changed,
      signature: { enabled: false, size: 'MEDIUM' },
      watermark: { enabled: false, placement: 'CENTER', fade: 'LIGHT' },
    });
    expect(saved.footerNote).toBe('Thank you');
    await waitFor(() => expect(notify.success).toHaveBeenCalled());
  });

  it('keeps unsaved edits when an image is uploaded', async () => {
    await mount(WITH_LOGO);
    const logo = within(block('Logo'));
    fireEvent.click(logo.getByRole('button', { name: 'Right' }));
    fireEvent.change(screen.getByLabelText('Footer note'), { target: { value: 'Visit again' } });

    // The server answers with what is saved: the old footer note and the logo on the left.
    api.uploadInvoiceBrandingImage.mockResolvedValue(
      settings({
        ...WITH_LOGO,
        signature: { ...STORED_IMAGE, enabled: true, size: 'MEDIUM' },
      }),
    );
    fireEvent.change(screen.getByLabelText('Signature image'), {
      target: { files: [imageFile('sign.png', 'image/png')] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Use picture' }));

    await within(block('Signature')).findByRole('img', { name: 'Your signature' });
    expect(logo.getByRole('button', { name: 'Right' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Footer note')).toHaveValue('Visit again');
  });

  it('does not send branding on save or preview when the member cannot edit', async () => {
    await mount({ ...ALL_IMAGES, canEdit: false });
    await previewRequested(1);
    expect(lastPreviewRequest()).not.toHaveProperty('branding');

    api.updateInvoiceSettings.mockResolvedValue(settings({ ...ALL_IMAGES, canEdit: false }));
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));

    await waitFor(() => expect(api.updateInvoiceSettings).toHaveBeenCalledTimes(1));
    const saved = api.updateInvoiceSettings.mock.calls[0][0] as UpdateInvoiceSettingsDto;
    expect(saved).not.toHaveProperty('branding');
    expect(saved.footerNote).toBe('Thank you');
  });

  it('is read-only for a member who cannot edit', async () => {
    await mount({ ...ALL_IMAGES, canEdit: false });

    expect(screen.getByText('Only the owner or a manager can change these.')).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: 'Your logo' })).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: 'Your signature' })).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: 'Your watermark' })).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: /^Upload / })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Replace / })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Remove / })).toBeNull();
    expect(screen.queryByLabelText('Logo image')).toBeNull();

    // The current choices still show, and cannot be changed.
    const logo = within(block('Logo'));
    expect(logo.getByRole('checkbox', { name: 'Show on bills' })).toBeChecked();
    expect(logo.getByRole('checkbox', { name: 'Show on bills' })).toBeDisabled();
    expect(logo.getByRole('button', { name: 'Right' })).toHaveAttribute('aria-pressed', 'true');
    expect(logo.getByRole('button', { name: 'Right' })).toBeDisabled();
    const watermark = within(block('Watermark'));
    expect(watermark.getByRole('checkbox', { name: 'Show on bills' })).not.toBeChecked();
    expect(watermark.getByRole('button', { name: 'Diagonal' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('says so, without an upload area, when a read-only member sees no image', async () => {
    await mount({ ...NO_IMAGES, canEdit: false });

    expect(screen.getByText('Only the owner or a manager can change these.')).toBeInTheDocument();
    expect(screen.getAllByText('Not added yet.')).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /^Upload / })).toBeNull();
  });

  it('does not show the read-only note to an editor', async () => {
    await mount(NO_IMAGES);
    expect(screen.queryByText('Only the owner or a manager can change these.')).toBeNull();
  });

  it("shows the server's message when an upload is refused", async () => {
    await mount(NO_IMAGES);
    api.uploadInvoiceBrandingImage.mockRejectedValue(
      new ApiError('Image must be at most 2 MB', { status: 400 }),
    );

    fireEvent.change(screen.getByLabelText('Logo image'), {
      target: { files: [imageFile('logo.png', 'image/png')] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Use picture' }));

    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledExactlyOnceWith('Image must be at most 2 MB'),
    );
    // The dialog stays open, ready for another try or a tighter trim.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Use picture' })).toBeEnabled());
    expect(screen.getByRole('dialog', { name: 'Edit logo' })).toBeInTheDocument();
    expect(screen.queryByText('Uploading…')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Upload logo' })).toBeEnabled();
  });

  it("shows the server's message when a removal fails and keeps the image", async () => {
    await mount(WITH_LOGO);
    api.deleteInvoiceBrandingImage.mockRejectedValue(
      new ApiError('Only the owner or a manager can change these', { status: 403 }),
    );
    const logo = within(block('Logo'));

    fireEvent.click(logo.getByRole('button', { name: 'Remove logo' }));
    fireEvent.click(logo.getByRole('button', { name: 'Yes, remove' }));

    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledExactlyOnceWith(
        'Only the owner or a manager can change these',
      ),
    );
    expect(logo.getByRole('button', { name: 'Remove logo' })).toBeEnabled();
    expect(logo.getByRole('checkbox', { name: 'Show on bills' })).toBeChecked();
  });

  it('shows a stand-in when the stored image cannot be fetched', async () => {
    api.getInvoiceBrandingImage.mockRejectedValue(new ApiError('Not found', { status: 404 }));
    await mount(WITH_LOGO);

    expect(
      await within(block('Logo')).findByRole('img', { name: 'Picture could not be shown' }),
    ).toBeInTheDocument();
  });

  it('lets go of the thumbnail when the section goes away', async () => {
    const { unmount } = await mount(WITH_LOGO);
    await within(block('Logo')).findByRole('img', { name: 'Your logo' });
    expect(revokeObjectURL).not.toHaveBeenCalled();

    unmount();
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:image-1');
  });

  it('fetches the new picture and lets go of the old one after a replacement', async () => {
    await mount(WITH_LOGO);
    const logo = within(block('Logo'));
    expect(await logo.findByRole('img', { name: 'Your logo' })).toHaveAttribute(
      'src',
      'blob:image-1',
    );
    // Same timestamp as before: the thumbnail must still be fetched again.
    api.uploadInvoiceBrandingImage.mockResolvedValue(settings(WITH_LOGO));

    fireEvent.change(screen.getByLabelText('Logo image'), {
      target: { files: [imageFile('new-logo.png', 'image/png')] },
    });
    fireEvent.click(logo.getByRole('button', { name: 'Use picture' }));

    await waitFor(() =>
      expect(logo.getByRole('img', { name: 'Your logo' })).toHaveAttribute('src', 'blob:image-2'),
    );
    expect(api.getInvoiceBrandingImage).toHaveBeenCalledTimes(2);
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:image-1');
  });
});

describe('<InvoiceSettingsSection> token number', () => {
  const TOKEN = { name: 'Token number (thermal and A4 bills)' };

  it('lets a cafe turn the token off', async () => {
    api.getActiveShop.mockResolvedValue({ name: 'Asha Cafe', verticalId: 'cafe' });
    api.updateInvoiceSettings.mockResolvedValue(settings());
    await mount();
    fireEvent.click(await screen.findByRole('checkbox', TOKEN));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.updateInvoiceSettings).toHaveBeenCalled());
    const sent = api.updateInvoiceSettings.mock.lastCall?.[0] as UpdateInvoiceSettingsDto;
    expect(sent.regularFields?.showTokenNo).toBe(false);
    expect(sent.basicFields?.showTokenNo).toBe(true);
  });

  it('is not listed for other shops', async () => {
    api.getActiveShop.mockResolvedValue({ name: 'Asha Medicals', verticalId: 'medical' });
    await mount();
    expect(screen.getByRole('checkbox', { name: 'Payment method' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', TOKEN)).toBeNull();
  });
});
