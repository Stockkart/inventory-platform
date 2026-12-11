/** What a trimmed picture is sent as. */
export type ImageCropOutputType = 'image/png' | 'image/jpeg';

/**
 * Longest side, in pixels, tried in turn until the trimmed picture is small enough to send. The
 * first is plenty for print; the rest are only reached by a detailed picture near the size limit.
 */
export const IMAGE_CROP_OUTPUT_SIDES = [2000, 1400, 1000, 700] as const;

/** A PNG stays a PNG (it may have see-through parts); anything else is sent as a JPEG. */
export function imageCropOutputType(sourceType: string): ImageCropOutputType {
  return sourceType === 'image/png' ? 'image/png' : 'image/jpeg';
}

/** The picked file's name with the extension of the type it is sent as. */
export function imageCropFileName(name: string, type: ImageCropOutputType): string {
  const dot = name.lastIndexOf('.');
  const base = (dot > 0 ? name.slice(0, dot) : name).trim() || 'picture';
  return `${base}.${type === 'image/png' ? 'png' : 'jpg'}`;
}

/** The selected part of a picture, in the picture's own pixels, and how far it was turned. */
export interface ImageCropSelection {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Degrees; 0 when the picture was not turned. */
  rotate: number;
}

/**
 * True when the whole picture is selected and it was not turned, so the picked file can be sent
 * as it is. Two pixels of slack: the selection is drawn on a scaled-down picture and rounds.
 */
export function isWholeImage(
  selection: ImageCropSelection,
  naturalWidth: number,
  naturalHeight: number,
): boolean {
  const slack = 2;
  return (
    selection.rotate % 360 === 0 &&
    selection.x <= slack &&
    selection.y <= slack &&
    selection.width >= naturalWidth - slack &&
    selection.height >= naturalHeight - slack
  );
}
