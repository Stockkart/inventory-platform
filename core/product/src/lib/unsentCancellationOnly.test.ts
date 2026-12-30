import { describe, expect, it } from 'vitest';
import { unsentCancellationOnly } from './unsentCancellationOnly';

describe('unsentCancellationOnly', () => {
  it.each([
    ['a sent line cut to nothing', [{ quantity: 0, baseQuantity: 0, kotSentQuantity: 1 }], true],
    [
      'a cut beside a new dish',
      [
        { quantity: 0, baseQuantity: 0, kotSentQuantity: 1 },
        { quantity: 1, baseQuantity: 1 },
      ],
      false,
    ],
    ['everything sent', [{ quantity: 2, baseQuantity: 2, kotSentQuantity: 2 }], false],
    ['an empty cart', [], false],
  ])('%s', (_, lines, expected) => {
    expect(unsentCancellationOnly(lines)).toBe(expected);
  });
});
