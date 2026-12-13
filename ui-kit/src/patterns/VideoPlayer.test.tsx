import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VideoPlayer, orderVideoSources } from './VideoPlayer';

const SOURCES = [
  { url: 'https://media.stockkart.co.in/help/k/v1/720.mp4', height: 720 },
  { url: 'https://media.stockkart.co.in/help/k/v1/1080.mp4', height: 1080 },
];

function stubWidth(narrow: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: narrow,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('orderVideoSources', () => {
  it('puts the biggest file first on wide screens and the smallest on narrow ones', () => {
    expect(orderVideoSources(SOURCES, false).map((s) => s.height)).toEqual([1080, 720]);
    expect(orderVideoSources(SOURCES, true).map((s) => s.height)).toEqual([720, 1080]);
  });

  it('drops sources without a url', () => {
    expect(orderVideoSources([{ url: '', height: 720 }], false)).toEqual([]);
  });
});

describe('VideoPlayer', () => {
  it('renders a playable video with the poster and the 1080p file first on wide screens', () => {
    stubWidth(false);
    render(
      <VideoPlayer
        sources={SOURCES}
        posterUrl="https://media.stockkart.co.in/help/k/v1/poster.jpg"
        title="Product Entry"
      />,
    );
    const video = screen.getByLabelText('Product Entry') as HTMLVideoElement;
    expect(video.tagName).toBe('VIDEO');
    expect(video.controls).toBe(true);
    expect(video.getAttribute('preload')).toBe('metadata');
    expect(video.getAttribute('poster')).toBe('https://media.stockkart.co.in/help/k/v1/poster.jpg');
    const urls = Array.from(video.querySelectorAll('source')).map((s) => s.getAttribute('src'));
    expect(urls).toEqual([SOURCES[1].url, SOURCES[0].url]);
  });

  it('offers the 720p file first on a phone', () => {
    stubWidth(true);
    render(<VideoPlayer sources={SOURCES} title="Scan and Sell" />);
    const video = screen.getByLabelText('Scan and Sell');
    expect(video.querySelector('source')?.getAttribute('src')).toBe(SOURCES[0].url);
    expect(video.hasAttribute('poster')).toBe(false);
  });

  it('keeps the same file when the screen width changes mid-play', () => {
    stubWidth(false);
    const { rerender } = render(<VideoPlayer sources={SOURCES} title="History" />);
    const before = screen.getByLabelText('History');
    stubWidth(true);
    rerender(<VideoPlayer sources={SOURCES} title="History" />);
    expect(screen.getByLabelText('History')).toBe(before);
    expect(before.querySelector('source')?.getAttribute('src')).toBe(SOURCES[1].url);
  });

  it('shows a message when no file can be played', () => {
    stubWidth(false);
    render(<VideoPlayer sources={SOURCES} title="Credit" />);
    const sources = screen.getByLabelText('Credit').querySelectorAll('source');
    fireEvent.error(sources[0]);
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.error(sources[1]);
    expect(screen.getByRole('alert')).toHaveTextContent('could not be played');
  });

  it('renders nothing without files', () => {
    stubWidth(false);
    const { container } = render(<VideoPlayer sources={[]} title="x" />);
    expect(container).toBeEmptyDOMElement();
  });
});
