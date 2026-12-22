import { describe, expect, it } from 'vitest';
import { qrStatusText } from './qrStatusText';

describe('qrStatusText', () => {
  it('says what is happening in words, never the raw status', () => {
    expect(qrStatusText(null)).toBe('Waiting for photos from your phone...');
    expect(qrStatusText('PENDING')).toBe('Waiting for photos from your phone...');
    expect(qrStatusText('UPLOADING')).toBe('Uploading photos from your phone...');
    expect(qrStatusText('PROCESSING')).toBe('Reading the invoice...');
  });
});
