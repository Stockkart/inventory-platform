import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TutorialResourceResponse } from '@inventory-platform/shell/types';

const { api, schemaStore } = vi.hoisted(() => ({
  api: { listForRoute: vi.fn(), list: vi.fn(), getByKey: vi.fn() },
  schemaStore: { fetchShopSchema: vi.fn() },
}));

vi.mock('../api/resources.api', () => ({ resourcesApi: api }));
vi.mock('@inventory-platform/session', () => ({
  useVerticalSchemaStore: { getState: () => schemaStore },
}));

import { ContextualHelpPanel } from './ContextualHelpPanel';

const HOSTED: TutorialResourceResponse = {
  id: '1',
  videoKey: 'help-product-entry',
  title: 'Product Entry',
  description: 'Stock in a vendor bill',
  youtubeUrl: null,
  youtubeVideoId: null,
  media: {
    provider: 'R2',
    sources: [
      { url: 'https://media.stockkart.co.in/help/help-product-entry/v1/1080.mp4', height: 1080 },
      { url: 'https://media.stockkart.co.in/help/help-product-entry/v1/720.mp4', height: 720 },
    ],
    posterUrl: 'https://media.stockkart.co.in/help/help-product-entry/v1/poster.jpg',
    durationSec: 155,
  },
  routePaths: ['/dashboard/product-entry'],
  sortOrder: 0,
};

const YOUTUBE: TutorialResourceResponse = {
  id: '2',
  videoKey: 'old-entry',
  title: 'Old walkthrough',
  description: '',
  youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  youtubeVideoId: 'dQw4w9WgXcQ',
  routePaths: ['/dashboard/product-entry'],
  sortOrder: 1,
};

function renderPanel() {
  return render(
    <ContextualHelpPanel
      open
      onClose={() => undefined}
      currentPath="/dashboard/product-entry"
      pageLabel="Product Entry"
    />,
  );
}

beforeEach(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  schemaStore.fetchShopSchema.mockResolvedValue({ verticalId: 'grocery', shopId: 's1' });
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('ContextualHelpPanel', () => {
  it('asks for the page videos with the shop vertical', async () => {
    api.listForRoute.mockResolvedValue([]);
    renderPanel();
    await waitFor(() =>
      expect(api.listForRoute).toHaveBeenCalledWith('/dashboard/product-entry', 'grocery'),
    );
    expect(await screen.findByText('No tutorials yet')).toBeInTheDocument();
  });

  it('still loads videos when the shop vertical is unknown', async () => {
    schemaStore.fetchShopSchema.mockRejectedValue(new Error('offline'));
    api.listForRoute.mockResolvedValue([]);
    renderPanel();
    await waitFor(() =>
      expect(api.listForRoute).toHaveBeenCalledWith('/dashboard/product-entry', null),
    );
  });

  it('does not wait long for a slow shop schema', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    schemaStore.fetchShopSchema.mockReturnValue(new Promise(() => undefined));
    api.listForRoute.mockResolvedValue([]);
    renderPanel();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600);
    });
    expect(api.listForRoute).toHaveBeenCalledWith('/dashboard/product-entry', null);
    vi.useRealTimers();
  });

  it('plays a hosted video in the native player, with its length and no YouTube link', async () => {
    api.listForRoute.mockResolvedValue([HOSTED]);
    renderPanel();
    expect(await screen.findByText('2:35')).toBeInTheDocument();
    expect(screen.queryByLabelText('Open Product Entry on YouTube')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Watch' }));

    const video = await screen.findByLabelText('Product Entry', { selector: 'video' });
    expect(video.querySelector('source')?.getAttribute('src')).toBe(HOSTED.media?.sources[0].url);
    expect(document.querySelector('iframe')).toBeNull();
  });

  it('keeps playing YouTube videos in the embed', async () => {
    api.listForRoute.mockResolvedValue([YOUTUBE]);
    renderPanel();
    expect(await screen.findByLabelText('Open Old walkthrough on YouTube')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Watch' }));

    await waitFor(() =>
      expect(document.querySelector('iframe')?.getAttribute('src')).toBe(
        'https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0',
      ),
    );
    expect(document.querySelector('video')).toBeNull();
  });
});
