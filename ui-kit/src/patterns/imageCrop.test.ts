import { describe, expect, it } from 'vitest';
import {
  IMAGE_CROP_OUTPUT_SIDES,
  imageCropFileName,
  imageCropOutputType,
  isWholeImage,
} from './imageCrop';

describe('imageCropOutputType', () => {
  it('keeps a PNG a PNG and sends anything else as a JPEG', () => {
    expect(imageCropOutputType('image/png')).toBe('image/png');
    expect(imageCropOutputType('image/jpeg')).toBe('image/jpeg');
    expect(imageCropOutputType('')).toBe('image/jpeg');
  });
});

describe('imageCropFileName', () => {
  it('gives the name the extension of the type it is sent as', () => {
    expect(imageCropFileName('logo.PNG', 'image/png')).toBe('logo.png');
    expect(imageCropFileName('shop.sign.jpeg', 'image/jpeg')).toBe('shop.sign.jpg');
    expect(imageCropFileName('scan.png', 'image/jpeg')).toBe('scan.jpg');
  });

  it('copes with a name that has no usable base', () => {
    expect(imageCropFileName('photo', 'image/jpeg')).toBe('photo.jpg');
    expect(imageCropFileName('.png', 'image/png')).toBe('.png.png');
    expect(imageCropFileName('', 'image/png')).toBe('picture.png');
  });
});

describe('isWholeImage', () => {
  const whole = { x: 0, y: 0, width: 800, height: 600, rotate: 0 };

  it('is true for the whole, unturned picture, within two pixels of rounding', () => {
    expect(isWholeImage(whole, 800, 600)).toBe(true);
    expect(isWholeImage({ ...whole, x: 2, width: 798 }, 800, 600)).toBe(true);
    expect(isWholeImage({ ...whole, rotate: 360 }, 800, 600)).toBe(true);
  });

  it('is false once the picture is trimmed on any side', () => {
    expect(isWholeImage({ ...whole, x: 3 }, 800, 600)).toBe(false);
    expect(isWholeImage({ ...whole, y: 40 }, 800, 600)).toBe(false);
    expect(isWholeImage({ ...whole, width: 797 }, 800, 600)).toBe(false);
    expect(isWholeImage({ ...whole, height: 300 }, 800, 600)).toBe(false);
  });

  it('is false once the picture is turned', () => {
    expect(isWholeImage({ ...whole, rotate: 90 }, 800, 600)).toBe(false);
    expect(isWholeImage({ ...whole, rotate: -90 }, 800, 600)).toBe(false);
    expect(isWholeImage({ ...whole, rotate: 180 }, 800, 600)).toBe(false);
  });
});

describe('IMAGE_CROP_OUTPUT_SIDES', () => {
  it('starts at 2000 pixels and only gets smaller', () => {
    expect(IMAGE_CROP_OUTPUT_SIDES[0]).toBe(2000);
    expect([...IMAGE_CROP_OUTPUT_SIDES].sort((a, b) => b - a)).toEqual([
      ...IMAGE_CROP_OUTPUT_SIDES,
    ]);
  });
});
