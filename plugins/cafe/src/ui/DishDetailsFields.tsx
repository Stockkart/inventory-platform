import { useRef, useState } from 'react';
import { compressInvoiceImage, pickedImageProblem } from '@inventory-platform/product';
import { shopMenuApi } from '@inventory-platform/product/api';
import { useNotify } from '@inventory-platform/session';
import {
  Box,
  Button,
  Input,
  SegmentedControl,
  Switch,
  Text,
  Textarea,
  fileDropzone,
  productChrome,
} from '@inventory-platform/ui-kit';
import type { FoodType, MenuItem } from '../types/menu';
import { useMenuPhotoThumbnail } from './useMenuPhotoThumbnail';

export const MAX_DESCRIPTION = 300;

const FOOD_TYPES = [
  { value: 'VEG', label: 'Veg' },
  { value: 'EGG', label: 'Egg' },
  { value: 'NON_VEG', label: 'Non-veg' },
  { value: 'NONE', label: 'Not set' },
] as const satisfies readonly { value: FoodType; label: string }[];

export interface DishDetailsFieldsProps {
  item: Pick<MenuItem, 'id' | 'name' | 'foodType' | 'spicy' | 'description' | 'photoKey'>;
  /** A placed stock lot: only the veg / non-veg mark is the shop's to set; the lot owns the rest. */
  stockItem: boolean;
  /** Owner, admin or manager. The server refuses a photo from anyone else, so the picker is hidden. */
  canUploadPhoto: boolean;
  onChange: (patch: Partial<MenuItem>) => void;
  /** True while a photo is being shrunk and uploaded, so the page can hold Save until it is done. */
  onUploadingChange: (uploading: boolean) => void;
}

/**
 * What a guest sees on a dish besides its name and price: the veg / non-veg mark, spicy, a short
 * description and a photo. A photo is shrunk here, uploaded when it is picked, and put on the dish
 * by the next Save; removing it sends an empty key, which clears it.
 */
export function DishDetailsFields({
  item,
  stockItem,
  canUploadPhoto,
  onChange,
  onUploadingChange,
}: DishDetailsFieldsProps) {
  const { error: notifyError } = useNotify;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const photo = useMenuPhotoThumbnail(stockItem ? null : item.photoKey);
  const name = item.name.trim() || 'this dish';
  const description = item.description ?? '';

  const pick = async (file: File) => {
    const problem = pickedImageProblem(file, 'Photo');
    if (problem) {
      notifyError(problem);
      return;
    }
    setUploading(true);
    onUploadingChange(true);
    try {
      const shrunk = await compressInvoiceImage(file, { maxSide: 1600, quality: 0.85 });
      const { photoKey } = await shopMenuApi.uploadPhoto(shrunk);
      onChange({ photoKey });
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'The photo could not be uploaded');
    } finally {
      setUploading(false);
      onUploadingChange(false);
    }
  };

  return (
    <Box className={productChrome.menuAdminDishDetails}>
      <SegmentedControl<FoodType>
        size="sm"
        aria-label={`Food type for ${name}`}
        value={item.foodType ?? 'NONE'}
        options={FOOD_TYPES}
        onChange={(foodType) => onChange({ foodType })}
      />
      {stockItem ? null : (
        <>
          <Switch
            id={`spicy-${item.id}`}
            label="Spicy"
            checked={item.spicy === true}
            onChange={(e) => onChange({ spicy: e.target.checked })}
          />
          <Textarea
            value={description}
            rows={2}
            placeholder="Short description (optional)"
            aria-label={`Description for ${name}`}
            aria-describedby={`description-count-${item.id}`}
            onChange={(e) => onChange({ description: e.target.value.slice(0, MAX_DESCRIPTION) })}
          />
          <Text
            as="span"
            id={`description-count-${item.id}`}
            variant="caption"
            color="secondary"
            className={productChrome.menuAdminDishCounter}
          >
            {`${description.length}/${MAX_DESCRIPTION}`}
          </Text>
          {canUploadPhoto || item.photoKey ? (
            <Box className={productChrome.menuAdminDishPhotoRow}>
              {photo.url ? (
                <img
                  src={photo.url}
                  alt={`${name} as shown to guests`}
                  className={productChrome.menuAdminDishPhoto}
                />
              ) : (
                <Box className={productChrome.menuAdminDishPhotoEmpty}>
                  {photo.status === 'loading'
                    ? '…'
                    : photo.status === 'failed'
                    ? 'No preview'
                    : 'No photo'}
                </Box>
              )}
              {canUploadPhoto ? (
                <>
                  <Input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg"
                    aria-label={`Photo for ${name}`}
                    className={fileDropzone.fileInput}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      // Cleared so choosing the same file again still fires a change.
                      e.target.value = '';
                      if (file) void pick(file);
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {uploading ? 'Uploading…' : item.photoKey ? 'Change photo' : 'Add photo'}
                  </Button>
                  {item.photoKey ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={uploading}
                      onClick={() => onChange({ photoKey: '' })}
                    >
                      Remove photo
                    </Button>
                  ) : null}
                </>
              ) : null}
            </Box>
          ) : null}
        </>
      )}
    </Box>
  );
}
