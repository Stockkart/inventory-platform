// Feature: guided-tour, R1: the page tour component.
import { useState } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GuidedTour, placeTourNote, type GuidedTourStep } from './GuidedTour';

const STEPS: GuidedTourStep[] = [
  { target: '[data-guide="one"]', title: 'First part', body: 'This is the first part.' },
  { target: '[data-guide="two"]', title: 'Second part', body: 'This is the second part.' },
  { target: '[data-guide="three"]', title: 'Third part', body: 'This is the third part.' },
];

// jsdom lays nothing out: give every element a size, except those marked as taking no space.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const empty = this.hasAttribute('data-no-size');
    const size = empty ? 0 : 100;
    return {
      x: 20,
      y: 20,
      top: 20,
      left: 20,
      width: size,
      height: size,
      right: 20 + size,
      bottom: 20 + size,
      toJSON: () => ({}),
    } as DOMRect;
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Page({
  parts = ['one', 'two', 'three'],
  onFinish = () => undefined,
  onSkip = () => undefined,
  onUnavailable,
  returnToScanBox = false,
  startOpen = true,
}: {
  parts?: string[];
  onFinish?: () => void;
  onSkip?: () => void;
  onUnavailable?: () => void;
  returnToScanBox?: boolean;
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  return (
    <>
      <input aria-label="Scan box" id="scan-box" />
      <button type="button" onClick={() => setOpen(true)}>
        Show me around
      </button>
      {parts.map((part) => (
        <div key={part} data-guide={part}>
          {part}
        </div>
      ))}
      <GuidedTour
        open={open}
        steps={STEPS}
        onFinish={() => {
          onFinish();
          setOpen(false);
        }}
        onSkip={() => {
          onSkip();
          setOpen(false);
        }}
        onUnavailable={
          onUnavailable
            ? () => {
                onUnavailable();
                setOpen(false);
              }
            : undefined
        }
        returnFocusTo={returnToScanBox ? () => document.getElementById('scan-box') : undefined}
      />
    </>
  );
}

describe('GuidedTour', () => {
  it('shows the first step with its counter and no Back button', () => {
    render(<Page />);

    const note = screen.getByRole('dialog', { name: 'First part' });
    expect(note).toHaveAttribute('aria-modal', 'true');
    expect(note).toHaveAccessibleDescription('This is the first part.');
    expect(screen.getByText('1 of 3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Skip' })).toBeInTheDocument();
  });

  it('Next and Back move one step at a time', async () => {
    const user = userEvent.setup();
    render(<Page />);

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('dialog', { name: 'Second part' })).toBeInTheDocument();
    expect(screen.getByText('2 of 3')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('dialog', { name: 'First part' })).toBeInTheDocument();
  });

  it('Done on the last step finishes; it does not count as a skip', async () => {
    const user = userEvent.setup();
    const onFinish = vi.fn();
    const onSkip = vi.fn();
    render(<Page onFinish={onFinish} onSkip={onSkip} />);

    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    // the last step offers Done, and no Skip
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Done' }));

    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onSkip).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Skip and Esc skip; they do not count as finishing', async () => {
    const user = userEvent.setup();
    const onFinish = vi.fn();
    const onSkip = vi.fn();
    const { unmount } = render(<Page onFinish={onFinish} onSkip={onSkip} />);

    await user.click(screen.getByRole('button', { name: 'Skip' }));
    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();

    render(<Page onFinish={onFinish} onSkip={onSkip} />);
    await user.keyboard('{Escape}');
    expect(onSkip).toHaveBeenCalledTimes(2);
    expect(onFinish).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('the arrow keys move, Enter presses Next, and Right on the last step finishes', async () => {
    const user = userEvent.setup();
    const onFinish = vi.fn();
    render(<Page onFinish={onFinish} />);

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('dialog', { name: 'Second part' })).toBeInTheDocument();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('dialog', { name: 'First part' })).toBeInTheDocument();
    // Left on the first step stays put
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('dialog', { name: 'First part' })).toBeInTheDocument();

    await user.keyboard('{Enter}');
    expect(screen.getByRole('dialog', { name: 'Second part' })).toBeInTheDocument();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('leaves out a step whose part is not on the page, and counts only the rest', async () => {
    const user = userEvent.setup();
    render(<Page parts={['one', 'three']} />);

    expect(screen.getByText('1 of 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('dialog', { name: 'Third part' })).toBeInTheDocument();
    expect(screen.getByText('2 of 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument();
  });

  it('leaves out a step whose part takes up no space (hidden)', () => {
    render(
      <>
        <div data-guide="one" data-no-size="">
          hidden
        </div>
        <div data-guide="two">two</div>
        <GuidedTour open steps={STEPS} onFinish={() => undefined} onSkip={() => undefined} />
      </>,
    );

    expect(screen.getByRole('dialog', { name: 'Second part' })).toBeInTheDocument();
    expect(screen.getByText('1 of 1')).toBeInTheDocument();
  });

  it('skips on past a part that went away while the tour was running', async () => {
    const user = userEvent.setup();
    render(<Page />);
    // e.g. the page folded that section away
    act(() => {
      document.querySelector('[data-guide="two"]')?.setAttribute('data-no-size', '');
    });

    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(screen.getByRole('dialog', { name: 'Third part' })).toBeInTheDocument();
  });

  it('shows nothing and says so when none of its parts is on the page', () => {
    const onUnavailable = vi.fn();
    const onFinish = vi.fn();
    const onSkip = vi.fn();
    render(<Page parts={[]} onUnavailable={onUnavailable} onFinish={onFinish} onSkip={onSkip} />);

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onUnavailable).toHaveBeenCalledTimes(1);
    expect(onFinish).not.toHaveBeenCalled();
    expect(onSkip).not.toHaveBeenCalled();
  });

  it('puts the cursor on Next, and keeps Tab inside the note', async () => {
    const user = userEvent.setup();
    render(<Page />);

    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Skip' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    // the page's own fields are never reached
    expect(screen.getByLabelText('Scan box')).not.toHaveFocus();
  });

  it('takes the cursor back when the page moves it while the tour is open', async () => {
    const user = userEvent.setup();
    render(<Page returnToScanBox />);

    // e.g. Scan & Sell refocusing its scan box after the bill reloads
    act(() => document.getElementById('scan-box')?.focus());
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    await user.keyboard('8901');
    expect(screen.getByLabelText('Scan box')).toHaveValue('');

    await user.keyboard('{Escape}');
    expect(screen.getByLabelText('Scan box')).toHaveFocus();
  });

  it('nothing typed reaches a page field that has the cursor', () => {
    render(<Page />);
    const field = screen.getByLabelText('Scan box');
    // a field that got the cursor without a focus event reaching the tour
    const press = new KeyboardEvent('keydown', { key: '8', bubbles: true, cancelable: true });
    field.dispatchEvent(press);

    expect(press.defaultPrevented).toBe(true);
  });

  it('gives the cursor back to where the page says when it closes', async () => {
    const user = userEvent.setup();
    render(<Page returnToScanBox />);

    await user.keyboard('{Escape}');

    expect(screen.getByLabelText('Scan box')).toHaveFocus();
  });

  it('without a place to return to, the cursor goes back to where it was', async () => {
    const user = userEvent.setup();
    render(<Page startOpen={false} />);
    const opener = screen.getByRole('button', { name: 'Show me around' });

    await user.click(opener);
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    await user.keyboard('{Escape}');

    expect(opener).toHaveFocus();
  });

  it('keeps key presses away from the page while it is open', async () => {
    const user = userEvent.setup();
    const pageKeys = vi.fn();
    document.addEventListener('keydown', pageKeys);
    try {
      render(<Page />);

      await user.keyboard('{F8}{Escape}');
      expect(pageKeys).not.toHaveBeenCalled();

      // closed again: the page hears its keys
      await user.keyboard('{F8}');
      expect(pageKeys).toHaveBeenCalledTimes(1);
    } finally {
      document.removeEventListener('keydown', pageKeys);
    }
  });

  it('lights up the part the step points at', () => {
    render(<Page />);

    const spot = document.querySelector<HTMLElement>('[data-guided-tour] > div:nth-child(2)');
    // target at 20,20 size 100, with 6 px of room around it
    expect(spot?.style.top).toBe('14px');
    expect(spot?.style.left).toBe('14px');
    expect(spot?.style.width).toBe('112px');
    expect(spot?.style.height).toBe('112px');
  });
});

describe('placeTourNote', () => {
  const viewport = { width: 1000, height: 700 };
  const note = { width: 340, height: 160 };

  it('goes below the part when there is room', () => {
    expect(placeTourNote({ top: 100, left: 50, width: 200, height: 40 }, note, viewport)).toEqual({
      top: 152,
      left: 50,
    });
  });

  it('goes above when there is no room below', () => {
    expect(placeTourNote({ top: 600, left: 50, width: 200, height: 60 }, note, viewport)).toEqual({
      top: 428,
      left: 50,
    });
  });

  it('goes beside a part as tall as the screen', () => {
    expect(placeTourNote({ top: 4, left: 4, width: 300, height: 692 }, note, viewport)).toEqual({
      top: 8,
      left: 316,
    });
    expect(placeTourNote({ top: 4, left: 700, width: 296, height: 692 }, note, viewport)).toEqual({
      top: 8,
      left: 348,
    });
  });

  it('never leaves the screen sideways', () => {
    const placed = placeTourNote({ top: 100, left: 900, width: 90, height: 40 }, note, viewport);
    expect(placed.left).toBe(1000 - 340 - 8);
  });

  it('is pinned inside the bottom corner when the part fills the screen', () => {
    expect(placeTourNote({ top: 4, left: 4, width: 992, height: 692 }, note, viewport)).toEqual({
      top: 700 - 160 - 8,
      left: 1000 - 340 - 8,
    });
  });
});
