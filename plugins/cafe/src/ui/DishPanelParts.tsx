import { useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { compressInvoiceImage, pickedImageProblem } from '@inventory-platform/product';
import { shopMenuApi } from '@inventory-platform/product/api';
import { useNotify } from '@inventory-platform/session';
import {
  INVOICE_BRANDING_ACCEPT,
  invoiceBrandingFileProblem,
} from '@inventory-platform/user/types';
import {
  Box,
  Button,
  Icon,
  Input,
  Text,
  cn,
  fileDropzone,
  productChrome,
} from '@inventory-platform/ui-kit';
import { FOOD_TYPES } from '../lib/foodTypes';
import type { FoodType, MenuItem } from '../types/menu';
import { dishInitials, toneTile } from './MenuDishRow';
import { useMenuPhotoThumbnail } from './useMenuPhotoThumbnail';

export interface DishPhotoTileProps {
  item: Pick<MenuItem, 'id' | 'name' | 'photoKey'>;
  /** Owner, admin or manager; the server refuses a photo from anyone else. */
  canUpload: boolean;
  onChange: (patch: Partial<MenuItem>) => void;
  onUploadingChange: (uploading: boolean) => void;
}

/**
 * The dish's photo at the top of its panel (cafe menu-tables M5): the picture, or its initials,
 * and a tap to add or change it. A photo is shrunk here, uploaded when picked, and kept by the next
 * Save dish; Remove sends an empty key, which clears it.
 */
export function DishPhotoTile({
  item,
  canUpload,
  onChange,
  onUploadingChange,
}: DishPhotoTileProps) {
  const { error: notifyError } = useNotify;
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const photo = useMenuPhotoThumbnail(item.photoKey);
  const name = item.name.trim() || 'this dish';

  const pick = async (file: File) => {
    const problem =
      invoiceBrandingFileProblem({ name: file.name, type: file.type, size: 0 }) ??
      pickedImageProblem(file, 'Photo');
    if (problem) {
      notifyError(problem);
      return;
    }
    setUploading(true);
    onUploadingChange(true);
    try {
      // Phone photos are often over the server's 2 MB and lie sideways; this makes them small and upright.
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
    <Box className={productChrome.dishPhotoBlock}>
      <Button
        type="button"
        variant="ghost"
        className={cn(productChrome.dishPhotoTile, !photo.url && toneTile(item.name))}
        disabled={!canUpload || uploading}
        aria-label={item.photoKey ? `Change photo of ${name}` : `Add a photo of ${name}`}
        onClick={() => fileRef.current?.click()}
      >
        {photo.url ? (
          <img
            src={photo.url}
            alt={`${name} as shown to guests`}
            className={productChrome.menuThumbImg}
          />
        ) : (
          <Text as="span" className={productChrome.dishPhotoInitials}>
            {dishInitials(item.name || 'New')}
          </Text>
        )}
        {canUpload ? (
          <Box as="span" className={productChrome.dishPhotoBadge} aria-hidden>
            <Icon icon={Camera} size="sm" />
          </Box>
        ) : null}
      </Button>
      {canUpload ? (
        <Input
          ref={fileRef}
          type="file"
          accept={INVOICE_BRANDING_ACCEPT}
          aria-label={`Photo for ${name}`}
          className={fileDropzone.fileInput}
          onChange={(e) => {
            const file = e.target.files?.[0];
            // Cleared so choosing the same file again still fires a change.
            e.target.value = '';
            if (file) void pick(file);
          }}
        />
      ) : null}
      {uploading ? (
        <Text variant="caption" color="secondary">
          Uploading…
        </Text>
      ) : canUpload && item.photoKey ? (
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ photoKey: '' })}>
          Remove photo
        </Button>
      ) : null}
    </Box>
  );
}

const MARK: Partial<Record<FoodType, string>> = {
  VEG: productChrome.menuFoodVeg,
  EGG: productChrome.menuFoodEgg,
  NON_VEG: productChrome.menuFoodNonVeg,
};

/** Veg / Egg / Non-veg as chips with the printed mark, and Not set. */
export function FoodTypeChips({
  name,
  value,
  onChange,
}: {
  name: string;
  value: FoodType;
  onChange: (foodType: FoodType) => void;
}) {
  return (
    <Box role="group" aria-label={`Food type for ${name}`} className={productChrome.dishTypeChips}>
      {FOOD_TYPES.map((type) => (
        <Button
          key={type.value}
          type="button"
          size="sm"
          variant="outline"
          aria-pressed={value === type.value}
          className={productChrome.dishTypeChip}
          onClick={() => onChange(type.value)}
        >
          {MARK[type.value] ? (
            <Box
              as="span"
              aria-hidden
              className={cn(productChrome.menuFoodDot, MARK[type.value])}
            />
          ) : null}
          {type.label}
        </Button>
      ))}
    </Box>
  );
}
