// cafe-dine-in-ux Part E: a working screen as a layer over its page.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Modal } from './Modal';
import { ScreenPanel } from './ScreenPanel';

afterEach(() => cleanup());

function Screen({ onBackdrop }: { onBackdrop?: () => void }) {
  return (
    <>
      <button type="button">Behind</button>
      <ScreenPanel label="Order for T4" onBackdrop={onBackdrop}>
        <button type="button">First</button>
        <input aria-label="Search" />
        <button type="button">Last</button>
      </ScreenPanel>
    </>
  );
}

describe('ScreenPanel', () => {
  it('is a modal dialog marked as a page layer, named for screen readers', () => {
    render(<Screen />);
    const panel = screen.getByRole('dialog', { name: 'Order for T4' });
    expect(panel).toHaveAttribute('aria-modal', 'true');
    expect(panel).toHaveAttribute('data-page-layer');
  });

  it('takes the focus when nothing inside has it, and leaves it with the screen that took it', () => {
    render(<Screen />);
    expect(document.activeElement).toBe(screen.getByRole('dialog'));
    cleanup();
    render(
      <ScreenPanel label="Order">
        <input aria-label="Search" autoFocus />
      </ScreenPanel>,
    );
    expect(document.activeElement).toBe(screen.getByLabelText('Search'));
  });

  it('keeps Tab inside: wraps at both ends and pulls a stray focus back', async () => {
    const user = userEvent.setup();
    render(<Screen />);
    screen.getByText('Last').focus();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByText('First'));
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(screen.getByText('Last'));
    screen.getByText('Behind').focus();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByText('First'));
  });

  it('does not close on Esc: the screen inside owns its keys', async () => {
    const onBackdrop = vi.fn();
    render(<Screen onBackdrop={onBackdrop} />);
    await userEvent.setup().keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(onBackdrop).not.toHaveBeenCalled();
  });

  it('reports a click on the dimmed page, not one inside the panel', () => {
    const onBackdrop = vi.fn();
    render(<Screen onBackdrop={onBackdrop} />);
    fireEvent.click(screen.getByText('First'));
    expect(onBackdrop).not.toHaveBeenCalled();
    const backdrop = screen.getByRole('dialog').parentElement;
    if (!backdrop) throw new Error('no backdrop');
    fireEvent.click(backdrop);
    expect(onBackdrop).toHaveBeenCalledTimes(1);
  });

  it('stops the page behind from scrolling while it is open, and puts that back', () => {
    document.body.style.overflow = 'auto';
    const { unmount } = render(<Screen />);
    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    expect(document.body.style.overflow).toBe('auto');
    document.body.style.overflow = '';
  });

  it('leaves Tab to a dialog opened inside it', async () => {
    const user = userEvent.setup();
    render(
      <ScreenPanel label="Order">
        <button type="button">Screen button</button>
        <Modal open>
          <button type="button">Only</button>
        </Modal>
      </ScreenPanel>,
    );
    screen.getByText('Only').focus();
    await user.tab();
    // Not wrapped to the screen's first button by the panel.
    expect(document.activeElement).not.toBe(screen.getByText('Screen button'));
  });
});
