import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ImageCropper } from './ImageCropper';

/** Stands in for the cropping library: records what it is asked to do. */
const lib = vi.hoisted(() => {
  const state = {
    selection: { x: 0, y: 0, width: 800, height: 600, rotate: 0 },
    /** Sizes of the pictures it hands back, one per request; 1000 bytes when none is queued. */
    blobSizes: [] as number[],
    calls: [] as string[],
    options: null as Record<string, unknown> | null,
  };
  class FakeCropper {
    constructor(_image: unknown, options: Record<string, unknown>) {
      state.options = options;
      queueMicrotask(() => (options.ready as () => void)());
    }
    getContainerData() {
      return { width: 400, height: 288 };
    }
    getImageData() {
      return { naturalWidth: 800, naturalHeight: 600, rotate: state.selection.rotate };
    }
    getCanvasData() {
      return { left: 8, top: 0, width: 384, height: 288, naturalWidth: 800, naturalHeight: 600 };
    }
    getCropBoxData() {
      return { left: 8, top: 0, width: 384, height: 288 };
    }
    getData() {
      return state.selection;
    }
    zoomTo(ratio: number) {
      state.calls.push(`zoomTo ${ratio.toFixed(2)}`);
    }
    setCanvasData(data: unknown) {
      state.calls.push(`setCanvasData ${JSON.stringify(data)}`);
    }
    setCropBoxData(data: unknown) {
      state.calls.push(`setCropBoxData ${JSON.stringify(data)}`);
    }
    clear() {
      state.calls.push('clear');
    }
    crop() {
      state.calls.push('crop');
    }
    rotate(degrees: number) {
      state.calls.push(`rotate ${degrees}`);
      state.selection = { ...state.selection, rotate: state.selection.rotate + degrees };
    }
    zoom(step: number) {
      state.calls.push(`zoom ${step}`);
    }
    move(x: number, y: number) {
      state.calls.push(`move ${x} ${y}`);
    }
    reset() {
      state.calls.push('reset');
    }
    destroy() {
      state.calls.push('destroy');
    }
    getCroppedCanvas(options: { maxWidth: number; fillColor?: string }) {
      state.calls.push(`canvas ${options.maxWidth} ${options.fillColor ?? 'clear'}`);
      const size = state.blobSizes.shift() ?? 1000;
      return {
        toBlob: (done: (blob: Blob) => void, type: string) =>
          done(new Blob([new Uint8Array(size)], { type })),
      };
    }
  }
  return { state, FakeCropper };
});
vi.mock('cropperjs', () => ({ default: lib.FakeCropper }));

const MAX_BYTES = 2 * 1024 * 1024;
const png = new File([new Uint8Array(10)], 'logo.png', { type: 'image/png' });
const jpeg = new File([new Uint8Array(10)], 'sign.jpeg', { type: 'image/jpeg' });
const trimmed = { x: 100, y: 50, width: 400, height: 300, rotate: 0 };

const onConfirm = vi.fn<(file: File) => void>();
const onCancel = vi.fn();
const originalCreate = URL.createObjectURL;
const originalRevoke = URL.revokeObjectURL;
const revoke = vi.fn();

beforeEach(() => {
  lib.state.selection = { x: 0, y: 0, width: 800, height: 600, rotate: 0 };
  lib.state.blobSizes = [];
  lib.state.calls = [];
  lib.state.options = null;
  onConfirm.mockReset();
  onCancel.mockReset();
  revoke.mockReset();
  URL.createObjectURL = () => 'blob:picked';
  URL.revokeObjectURL = revoke;
});

afterEach(() => {
  cleanup();
  URL.createObjectURL = originalCreate;
  URL.revokeObjectURL = originalRevoke;
});

/** Shown and ready: the library has laid the picture out. */
async function mount(file = png, busy = false) {
  const view = render(
    <ImageCropper
      file={file}
      label="logo"
      maxBytes={MAX_BYTES}
      busy={busy}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  );
  await waitFor(() => expect(lib.state.options).not.toBeNull());
  if (!busy) {
    await waitFor(() => expect(screen.getByRole('button', { name: 'Use picture' })).toBeEnabled());
  }
  return view;
}

const stage = () => screen.getByRole('application');
const use = () => fireEvent.click(screen.getByRole('button', { name: 'Use picture' }));

describe('ImageCropper', () => {
  it('shows the picture with the whole of it selected and the tools ready', async () => {
    await mount();

    expect(screen.getByRole('group', { name: 'Trim the logo' })).toBeInTheDocument();
    expect(lib.state.options).toMatchObject({
      viewMode: 1,
      dragMode: 'move',
      cropBoxMovable: false,
      autoCropArea: 1,
      background: false,
    });
    for (const name of ['Turn left', 'Turn right', 'Zoom out', 'Zoom in', 'Reset', 'Cancel']) {
      expect(screen.getByRole('button', { name })).toBeEnabled();
    }
    expect(
      screen.getByText('Drag the corners to trim. Drag the picture to move it.'),
    ).toBeInTheDocument();
  });

  it('sends the picked file itself when nothing was changed', async () => {
    await mount();

    use();

    expect(onConfirm).toHaveBeenCalledExactlyOnceWith(png);
    expect(lib.state.calls.filter((call) => call.startsWith('canvas'))).toEqual([]);
  });

  it('sends a trimmed PNG as a new PNG, see-through parts kept', async () => {
    await mount();
    lib.state.selection = trimmed;

    use();

    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    const sent = onConfirm.mock.calls[0][0];
    expect(sent).not.toBe(png);
    expect(sent.name).toBe('logo.png');
    expect(sent.type).toBe('image/png');
    expect(lib.state.calls).toContain('canvas 2000 clear');
  });

  it('sends a trimmed JPEG as a JPEG on white', async () => {
    await mount(jpeg);
    lib.state.selection = trimmed;

    use();

    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    const sent = onConfirm.mock.calls[0][0];
    expect(sent.name).toBe('sign.jpg');
    expect(sent.type).toBe('image/jpeg');
    expect(lib.state.calls).toContain('canvas 2000 #ffffff');
  });

  it('makes the picture smaller until it is within the size limit', async () => {
    await mount();
    lib.state.selection = trimmed;
    lib.state.blobSizes = [MAX_BYTES + 1, MAX_BYTES + 1, 500];

    use();

    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    expect(onConfirm.mock.calls[0][0].size).toBe(500);
    expect(lib.state.calls.filter((call) => call.startsWith('canvas'))).toEqual([
      'canvas 2000 clear',
      'canvas 1400 clear',
      'canvas 1000 clear',
    ]);
  });

  it('says so, and sends nothing, when the picture cannot be made small enough', async () => {
    await mount();
    lib.state.selection = trimmed;
    lib.state.blobSizes = Array(4).fill(MAX_BYTES + 1);

    use();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This picture is too detailed to send. Trim it smaller or choose another file.',
    );
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Use picture' })).toBeEnabled();
  });

  it('turns the picture a quarter turn, refits it and selects all of it again', async () => {
    await mount();

    fireEvent.click(screen.getByRole('button', { name: 'Turn right' }));

    // 800 x 600 on its side is 600 x 800: it fits a 400 x 288 frame at 288 / 800
    expect(lib.state.calls).toEqual([
      'clear',
      'rotate 90',
      'zoomTo 0.36',
      'setCanvasData {"left":8,"top":0}',
      'crop',
      'setCropBoxData {"left":8,"top":0,"width":384,"height":288}',
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'Turn left' }));
    expect(lib.state.calls).toContain('rotate -90');
  });

  it('sends a turned picture as a new file even with all of it selected', async () => {
    await mount();
    fireEvent.click(screen.getByRole('button', { name: 'Turn right' }));

    use();

    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    expect(onConfirm.mock.calls[0][0]).not.toBe(png);
  });

  it('zooms with the buttons and with plus and minus', async () => {
    await mount();

    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }));
    fireEvent.keyDown(stage(), { key: '+' });
    fireEvent.keyDown(stage(), { key: '-' });

    expect(lib.state.calls).toEqual(['zoom 0.25', 'zoom -0.25', 'zoom 0.25', 'zoom -0.25']);
  });

  it('stops zooming in at eight times the size that fits', async () => {
    await mount();
    const zoom = lib.state.options?.zoom as (event: unknown) => void;
    const fit = 384 / 800;
    const attempt = (ratio: number, oldRatio: number) => {
      const event = { detail: { ratio, oldRatio }, preventDefault: vi.fn() };
      zoom(event);
      return event.preventDefault.mock.calls.length === 1;
    };

    expect(attempt(fit * 7.9, fit * 7)).toBe(false);
    expect(attempt(fit * 8.1, fit * 7.9)).toBe(true);
    // zooming back out is always allowed
    expect(attempt(fit * 9, fit * 10)).toBe(false);
  });

  it('moves the picture with the arrow keys and resizes the selection with Shift', async () => {
    await mount();

    fireEvent.keyDown(stage(), { key: 'ArrowLeft' });
    fireEvent.keyDown(stage(), { key: 'ArrowDown' });
    fireEvent.keyDown(stage(), { key: 'ArrowRight', shiftKey: true });
    fireEvent.keyDown(stage(), { key: 'ArrowUp', shiftKey: true });

    expect(lib.state.calls).toEqual([
      'move -10 0',
      'move 0 10',
      'setCropBoxData {"width":394,"height":288}',
      'setCropBoxData {"width":384,"height":278}',
    ]);
  });

  it('starts again on Reset', async () => {
    await mount();

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));

    expect(lib.state.calls).toEqual(['reset']);
  });

  it('cancels without sending, and tidies up when it goes away', async () => {
    const view = await mount();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();

    view.unmount();
    expect(lib.state.calls).toContain('destroy');
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:picked');
  });

  it('locks everything while the picture is being sent', async () => {
    await mount(png, true);
    await waitFor(() => expect(lib.state.options).not.toBeNull());

    for (const name of ['Turn left', 'Turn right', 'Zoom out', 'Zoom in', 'Reset', 'Cancel']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
    fireEvent.keyDown(stage(), { key: 'ArrowLeft' });
    expect(lib.state.calls).toEqual([]);
  });
});
