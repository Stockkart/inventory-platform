/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { FoodTypeMark } from './FoodTypeMark';

afterEach(() => {
  cleanup();
});

describe('FoodTypeMark', () => {
  it.each([
    ['VEG', 'Veg'],
    ['EGG', 'Egg'],
    ['NON_VEG', 'Non-veg'],
  ] as const)('%s is announced as %s', (foodType, label) => {
    render(<FoodTypeMark foodType={foodType} />);

    expect(screen.getByRole('img', { name: label })).toBeTruthy();
  });

  it.each([[null], [undefined], ['NONE' as const]])('%s shows nothing', (foodType) => {
    const { container } = render(<FoodTypeMark foodType={foodType} />);

    expect(container.firstChild).toBeNull();
  });
});
