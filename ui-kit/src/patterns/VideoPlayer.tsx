import { useEffect, useState } from 'react';
import styles from './VideoPlayer.module.css';

export interface VideoPlayerSource {
  url: string;
  /** Picture height in pixels, e.g. 1080 or 720. */
  height: number;
}

export interface VideoPlayerProps {
  /** The same video at different sizes; order does not matter. */
  sources: VideoPlayerSource[];
  posterUrl?: string | null;
  /** Accessible name of the player. */
  title: string;
  /** Shown instead of the player when no file can be played. */
  errorMessage?: string;
  className?: string;
}

/** Phones and small tablets get the smaller file first (less data, same readable text). */
export const VIDEO_PLAYER_NARROW_QUERY = '(max-width: 767px)';

/** Biggest file first on wide screens, smallest first on narrow ones. */
export function orderVideoSources(
  sources: VideoPlayerSource[],
  narrow: boolean,
): VideoPlayerSource[] {
  const valid = sources.filter((s) => Boolean(s.url));
  return [...valid].sort((a, b) => (narrow ? a.height - b.height : b.height - a.height));
}

function isNarrowScreen(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(VIDEO_PLAYER_NARROW_QUERY).matches
    : false;
}

/**
 * Plays hosted MP4 help videos with the browser's own controls. The browser streams the file in
 * pieces (HTTP range requests) and only fetches what is watched; `preload="metadata"` keeps the
 * first load to the file header until the user presses play.
 *
 * The file is chosen once, after mount: the server and the first client render agree (biggest
 * first), and turning a phone sideways mid-play does not swap the file and restart the video.
 */
export function VideoPlayer({
  sources,
  posterUrl,
  title,
  errorMessage = 'This video could not be played. Check your connection and try again.',
  className,
}: VideoPlayerProps) {
  const [ordered, setOrdered] = useState(() => orderVideoSources(sources, false));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setOrdered(orderVideoSources(sources, isNarrowScreen()));
    setFailed(false);
  }, [sources]);

  if (ordered.length === 0) return null;
  const frameClass = [styles.frame, className].filter(Boolean).join(' ');
  if (failed) {
    return (
      <div className={frameClass}>
        <p className={styles.error} role="alert">
          {errorMessage}
        </p>
      </div>
    );
  }
  const last = ordered[ordered.length - 1].url;
  return (
    <div className={frameClass}>
      <video
        className={styles.video}
        controls
        playsInline
        preload="metadata"
        poster={posterUrl ?? undefined}
        aria-label={title}
        title={title}
      >
        {ordered.map((source) => (
          <source
            key={source.url}
            src={source.url}
            type="video/mp4"
            // The browser tries each source in turn; only the last one failing means no video.
            onError={source.url === last ? () => setFailed(true) : undefined}
          />
        ))}
      </video>
    </div>
  );
}
