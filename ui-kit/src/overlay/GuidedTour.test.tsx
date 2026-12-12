// Feature: guided-tour, R1: the page tour component.
import { useState } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GuidedTour,
  STEP_OPTIONAL_WAIT_MS,
  STEP_PREPARE_WAIT_MS,
  placeTourNote,
  type GuidedTourStep,
} from './GuidedTour';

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

/** A page with two tabs; the tour's second step lives on the second tab. */
function TabbedPage({ onFinish = () => undefined }: { onFinish?: () => void }) {
  const [tab, setTab] = useState<'sales' | 'returns'>('sales');
  const [open, setOpen] = useState(true);
  const steps: GuidedTourStep[] = [
    {
      target: '[data-guide="sales"]',
      title: 'Sales',
      body: 'The sales list.',
      prepare: () => setTab('sales'),
    },
    {
      target: '[data-guide="returns"]',
      title: 'Returns',
      body: 'The returns list.',
      prepare: () => setTab('returns'),
    },
    {
      target: '[data-guide="nowhere"]',
      title: 'Never appears',
      body: 'Its part never shows.',
      prepare: () => setTab('sales'),
    },
    { target: '[data-guide="tabs"]', title: 'Tabs', body: 'Switch lists here.' },
  ];
  return (
    <>
      <div data-guide="tabs">
        <button type="button" onClick={() => setTab('sales')}>
          Sales tab
        </button>
      </div>
      {tab === 'sales' ? (
        <div data-guide="sales">sales</div>
      ) : (
        <div data-guide="returns">returns</div>
      )}
      <p>Showing {tab}</p>
      <GuidedTour
        open={open}
        steps={steps}
        onFinish={() => {
          onFinish();
          setOpen(false);
        }}
        onSkip={() => setOpen(false)}
      />
    </>
  );
}

describe('GuidedTour: steps that bring their part on screen', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts a prepared step before it is tried, switches the tab, then shows it', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<TabbedPage />);
    expect(screen.getByText('1 of 4')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByRole('dialog', { name: 'Returns' })).toBeInTheDocument();
    expect(screen.getByText('Showing returns')).toBeInTheDocument();
    expect(screen.getByText('2 of 4')).toBeInTheDocument();
  });

  it('a step whose part never appears is dropped after the wait, and the count shrinks', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<TabbedPage />);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByRole('dialog', { name: 'Returns' });

    await user.click(screen.getByRole('button', { name: 'Next' }));
    // still waiting: the previous step stays on show
    expect(screen.getByRole('dialog', { name: 'Returns' })).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(STEP_PREPARE_WAIT_MS + 100);
    });

    expect(screen.getByRole('dialog', { name: 'Tabs' })).toBeInTheDocument();
    expect(screen.getByText('3 of 3')).toBeInTheDocument();
  });

  it('Back onto a step on another tab switches back to that tab', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<TabbedPage />);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByRole('dialog', { name: 'Returns' });

    await user.click(screen.getByRole('button', { name: 'Back' }));

    expect(await screen.findByRole('dialog', { name: 'Sales' })).toBeInTheDocument();
    expect(screen.getByText('Showing sales')).toBeInTheDocument();
  });

  it('closing while a step waits for its part cancels the wait', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onFinish = vi.fn();
    render(<TabbedPage onFinish={onFinish} />);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByRole('dialog', { name: 'Returns' });
    await user.click(screen.getByRole('button', { name: 'Next' }));

    await user.keyboard('{Escape}');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(STEP_PREPARE_WAIT_MS + 100);
    });

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('an optional step whose part is not there is left out after a short wait, not the long one', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const prepare = vi.fn();
    render(
      <>
        <div data-guide="one">one</div>
        <div data-guide="three">three</div>
        <GuidedTour
          open
          steps={[STEPS[0], { ...STEPS[1], prepare, optional: true }, STEPS[2]]}
          onFinish={() => undefined}
          onSkip={() => undefined}
        />
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(prepare).toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(STEP_OPTIONAL_WAIT_MS + 100);
    });

    expect(STEP_OPTIONAL_WAIT_MS + 100).toBeLessThan(STEP_PREPARE_WAIT_MS);
    expect(screen.getByRole('dialog', { name: 'Third part' })).toBeInTheDocument();
    expect(screen.getByText('2 of 2')).toBeInTheDocument();
  });
});

describe('placeTourNote', () => {
  const viewport = { width: 1000, height: 700 };
  const note = { width: 340, height: 160 };

  it('goes below the part when there is room', () => {
    expect(
      placeTourNote({ top: 100, left: 50, width: 200, height: 40 }, note, viewport),
    ).toMatchObject({
      top: 152,
      left: 50,
    });
  });

  it('goes above when there is no room below', () => {
    expect(
      placeTourNote({ top: 600, left: 50, width: 200, height: 60 }, note, viewport),
    ).toMatchObject({
      top: 428,
      left: 50,
    });
  });

  it('goes beside a part as tall as the screen', () => {
    expect(
      placeTourNote({ top: 4, left: 4, width: 300, height: 692 }, note, viewport),
    ).toMatchObject({
      top: 8,
      left: 316,
    });
    expect(
      placeTourNote({ top: 4, left: 700, width: 296, height: 692 }, note, viewport),
    ).toMatchObject({
      top: 8,
      left: 348,
    });
  });

  it('never leaves the screen sideways', () => {
    const placed = placeTourNote({ top: 100, left: 900, width: 90, height: 40 }, note, viewport);
    expect(placed.left).toBe(1000 - 340 - 8);
  });

  it('lights only the top of a part that fills the screen, with the note under it', () => {
    const tall = { top: 4, left: 4, width: 992, height: 692 };
    const placed = placeTourNote(tall, note, viewport);

    expect(placed.spot).toEqual({ ...tall, height: 700 - 8 - 160 - 12 - 4 });
    expect(placed.top).toBe(placed.spot.top + placed.spot.height + 12);
    expect(placed.top + note.height).toBeLessThanOrEqual(700 - 8);
    // the note keeps its 8 px margin from the screen edge
    expect(placed.left).toBe(8);
  });

  it('keeps the part whole when it fits beside or around the note', () => {
    const part = { top: 100, left: 50, width: 200, height: 40 };
    expect(placeTourNote(part, note, viewport).spot).toBe(part);
  });

  it('is pinned inside the bottom corner when even a cut-short part leaves no room', () => {
    const low = { top: 600, left: 4, width: 992, height: 96 };
    expect(placeTourNote(low, { width: 340, height: 600 }, viewport)).toMatchObject({
      top: 700 - 600 - 8,
      left: 1000 - 340 - 8,
    });
  });
});
