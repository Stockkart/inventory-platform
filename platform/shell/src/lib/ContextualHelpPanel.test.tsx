// Feature: guided-tour, R2.4: "Show me around" in "Help for this page".
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContextualHelpPanel } from './ContextualHelpPanel';
import {
  guideTarget,
  onPageGuideStartRequest,
  resetPageGuidesForTests,
  usePageGuide,
} from '@inventory-platform/routing';

vi.mock('../api/resources.api', () => ({
  resourcesApi: { listForRoute: vi.fn(async () => []) },
}));

function PageWithTour() {
  usePageGuide({
    id: 'demo',
    steps: [{ target: guideTarget('demo.one'), title: 'One', body: 'First.' }],
  });
  return null;
}

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  resetPageGuidesForTests();
});

async function renderPanel(withTour: boolean, onClose = vi.fn()) {
  render(
    <>
      {withTour ? <PageWithTour /> : null}
      <ContextualHelpPanel open onClose={onClose} currentPath="/dashboard/demo" pageLabel="Demo" />
    </>,
  );
  // the tutorial list has loaded
  await screen.findByText('No tutorials yet');
  return onClose;
}

describe('ContextualHelpPanel: Show me around', () => {
  it('is offered when the open page has a tour', async () => {
    await renderPanel(true);

    expect(screen.getByRole('button', { name: 'Show me around' })).toBeInTheDocument();
  });

  it('is not offered on a page without a tour', async () => {
    await renderPanel(false);

    expect(screen.queryByRole('button', { name: 'Show me around' })).toBeNull();
  });

  it('closes the help panel, then asks for the tour', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const start = vi.fn();
    onPageGuideStartRequest(start);
    const onClose = await renderPanel(true);

    await user.click(screen.getByRole('button', { name: 'Show me around' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });

    expect(start).toHaveBeenCalledTimes(1);
  });
});
