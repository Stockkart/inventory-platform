/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { MenuItem } from '../types/menu';
import { DishDetailsFields } from './DishDetailsFields';

const uploadPhoto = vi.fn();
const photoBlob = vi.fn();
const compress = vi.fn();
const notifyError = vi.fn();

vi.mock('@inventory-platform/product/api', () => ({
  shopMenuApi: {
    uploadPhoto: (...args: unknown[]) => uploadPhoto(...args),
    photoBlob: (...args: unknown[]) => photoBlob(...args),
  },
}));
vi.mock('@inventory-platform/product', () => ({
  compressInvoiceImage: (...args: unknown[]) => compress(...args),
  pickedImageProblem: (file: { type: string }) =>
    file.type.startsWith('image/') ? null : 'Photo: must be an image file',
}));
vi.mock('@inventory-platform/session', () => ({
  useNotify: { success: vi.fn(), error: (...args: unknown[]) => notifyError(...args) },
}));

const dish: Pick<MenuItem, 'id' | 'name' | 'foodType' | 'spicy' | 'description' | 'photoKey'> = {
  id: 'm1',
  name: 'Chips',
  foodType: 'VEG',
  spicy: false,
  description: '',
  photoKey: null,
};

function show(
  props: Partial<{
    item: typeof dish;
    stockItem: boolean;
    canUploadPhoto: boolean;
  }> = {},
) {
  const onChange = vi.fn();
  const onUploadingChange = vi.fn();
  render(
    <DishDetailsFields
      item={props.item ?? dish}
      stockItem={props.stockItem ?? false}
      canUploadPhoto={props.canUploadPhoto ?? true}
      onChange={onChange}
      onUploadingChange={onUploadingChange}
    />,
  );
  return Object.assign(onChange, { onUploadingChange });
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:photo');
  URL.revokeObjectURL = vi.fn();
  photoBlob.mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }));
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('DishDetailsFields', () => {
  it('descriptionStopsAt300', () => {
    const onChange = show();
    const box = screen.getByLabelText('Description for Chips') as HTMLTextAreaElement;

    fireEvent.change(box, { target: { value: 'x'.repeat(301) } });

    expect(onChange).toHaveBeenCalledWith({ description: 'x'.repeat(300) });
  });

  it('showsHowManyCharactersAreLeft', () => {
    show({ item: { ...dish, description: 'Crispy' } });

    expect(screen.getByText('6/300')).toBeTruthy();
  });

  it('notSetSendsNone', () => {
    const onChange = show();

    fireEvent.click(screen.getByRole('button', { name: 'Not set' }));

    expect(onChange).toHaveBeenCalledWith({ foodType: 'NONE' });
  });

  it('choosingNonVegSendsNonVeg', () => {
    const onChange = show();

    fireEvent.click(screen.getByRole('button', { name: 'Non-veg' }));

    expect(onChange).toHaveBeenCalledWith({ foodType: 'NON_VEG' });
  });

  it('spicyIsToggledFromTheSwitch', () => {
    const onChange = show();

    fireEvent.click(screen.getByLabelText('Spicy'));

    expect(onChange).toHaveBeenCalledWith({ spicy: true });
  });

  it('removingThePhotoSendsAnEmptyKey', async () => {
    const onChange = show({ item: { ...dish, photoKey: 'shops/s/menu/dish-a.jpg' } });

    fireEvent.click(await screen.findByRole('button', { name: 'Remove photo' }));

    expect(onChange).toHaveBeenCalledWith({ photoKey: '' });
  });

  it('pickingAPhotoShrinksThenUploads', async () => {
    const shrunk = new File(['s'], 'p.jpg', { type: 'image/jpeg' });
    compress.mockResolvedValue(shrunk);
    uploadPhoto.mockResolvedValue({ photoKey: 'shops/s/menu/dish-new.jpg' });
    const onChange = show();
    const picked = new File(['big'], 'big.png', { type: 'image/png' });

    fireEvent.change(screen.getByLabelText('Photo for Chips'), { target: { files: [picked] } });

    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith({ photoKey: 'shops/s/menu/dish-new.jpg' }),
    );
    expect(compress).toHaveBeenCalledWith(picked, expect.objectContaining({ maxSide: 1600 }));
    expect(uploadPhoto).toHaveBeenCalledWith(shrunk);
  });

  it('aFailedUploadLeavesTheItemAloneAndSaysSo', async () => {
    compress.mockResolvedValue(new File(['s'], 'p.jpg'));
    uploadPhoto.mockRejectedValue(new Error('Only the owner can change dish photos'));
    const onChange = show();

    fireEvent.change(screen.getByLabelText('Photo for Chips'), {
      target: { files: [new File(['b'], 'b.png', { type: 'image/png' })] },
    });

    await waitFor(() => expect(notifyError).toHaveBeenCalled());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('aCashierSeesThePhotoButCannotPickOne', async () => {
    show({ item: { ...dish, photoKey: 'shops/s/menu/dish-cashier.jpg' }, canUploadPhoto: false });

    await waitFor(() => expect(photoBlob).toHaveBeenCalled());
    expect(screen.queryByLabelText('Photo for Chips')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove photo' })).toBeNull();
  });

  it('noEmptyPhotoBoxWhenNoOneCanAddAPhoto', () => {
    show({ canUploadPhoto: false });
    expect(screen.queryByText('No photo')).toBeNull();
  });

  it('theEmptyPhotoBoxShowsWhenAPhotoCanBeAdded', () => {
    show({ canUploadPhoto: true });
    expect(screen.getByText('No photo')).toBeTruthy();
  });

  it('aPlacedStockItemShowsOnlyTheFoodType', () => {
    show({ stockItem: true });

    expect(screen.getByRole('button', { name: 'Veg' })).toBeTruthy();
    expect(screen.queryByLabelText('Spicy')).toBeNull();
    expect(screen.queryByLabelText('Description for Chips')).toBeNull();
    expect(screen.queryByLabelText('Photo for Chips')).toBeNull();
  });

  it('tellsThePageWhileAPhotoIsUploading', async () => {
    compress.mockResolvedValue(new File(['s'], 'p.jpg'));
    uploadPhoto.mockResolvedValue({ photoKey: 'shops/s/menu/dish-new.jpg' });
    const onChange = show();

    fireEvent.change(screen.getByLabelText('Photo for Chips'), {
      target: { files: [new File(['b'], 'b.png', { type: 'image/png' })] },
    });

    await waitFor(() => expect(onChange.onUploadingChange).toHaveBeenLastCalledWith(false));
    expect(onChange.onUploadingChange).toHaveBeenCalledWith(true);
  });

  it('aFileThatIsNotAnImageIsRefusedWithItsReason', async () => {
    const onChange = show();

    fireEvent.change(screen.getByLabelText('Photo for Chips'), {
      target: { files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] },
    });

    await waitFor(() => expect(notifyError).toHaveBeenCalledWith('Photo: must be an image file'));
    expect(compress).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('theCounterIsLinkedToTheDescription', () => {
    show({ item: { ...dish, description: 'Crispy' } });

    const box = screen.getByLabelText('Description for Chips');
    const counter = document.getElementById(box.getAttribute('aria-describedby') ?? '');

    expect(counter?.textContent).toBe('6/300');
  });

  it('theSamePhotoIsFetchedOnceHoweverOftenItsRowMounts', async () => {
    const item = { ...dish, photoKey: 'shops/s/menu/dish-cached.jpg' };
    show({ item });
    await waitFor(() => expect(photoBlob).toHaveBeenCalledTimes(1));
    cleanup();

    show({ item });

    await screen.findByRole('img', { name: /Chips/ });
    expect(photoBlob).toHaveBeenCalledTimes(1);
  });
});
