import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Grid } from './Grid';

describe('Grid', () => {
  it('adds collapsePhone only when collapse is set', () => {
    const { container, rerender } = render(<Grid columns={2}>x</Grid>);
    const plain = (container.firstChild as HTMLElement).className;
    expect(plain).not.toContain('collapsePhone');
    rerender(
      <Grid columns={2} collapse>
        x
      </Grid>,
    );
    const el = container.firstChild as HTMLElement;
    expect(el.className).toContain('collapsePhone');
    expect(el.className.replace(/\s*\S*collapsePhone\S*/, '')).toBe(plain);
  });

  it('does not forward collapse to the DOM', () => {
    const { container } = render(<Grid collapse>x</Grid>);
    expect((container.firstChild as HTMLElement).hasAttribute('collapse')).toBe(false);
  });
});
