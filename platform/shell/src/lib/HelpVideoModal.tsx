import type { ComponentPropsWithoutRef } from 'react';
import { Box, Link, Modal, Text, VideoPlayer, shellChrome } from '@inventory-platform/ui-kit';
import type { TutorialResourceResponse } from '@inventory-platform/shell/types';

type HelpVideoModalProps = {
  video: TutorialResourceResponse | null;
  open: boolean;
  onClose: () => void;
  title?: string;
};

type IframeBoxProps = ComponentPropsWithoutRef<'iframe'> & {
  className?: string;
};

function IframeBox({ className, ...rest }: IframeBoxProps) {
  return <Box as="iframe" className={className} {...(rest as Record<string, unknown>)} />;
}

/** True when the video is one of our hosted MP4s rather than a YouTube link. */
export function isHostedVideo(video: TutorialResourceResponse | null | undefined): boolean {
  return Boolean(video?.media && video.media.provider === 'R2' && video.media.sources?.length);
}

/** "2:35" for a duration in seconds; null when unknown. */
export function formatVideoDuration(seconds: number | null | undefined): string | null {
  if (!seconds || seconds <= 0) return null;
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** Plays a help video: our hosted MP4s with the native player, otherwise the YouTube embed. */
export function HelpVideoModal({ video, open, onClose, title }: HelpVideoModalProps) {
  if (!video) return null;

  const hosted = isHostedVideo(video) ? video.media : null;
  const embedSrc =
    !hosted && video.youtubeVideoId
      ? `https://www.youtube.com/embed/${video.youtubeVideoId}`
      : null;

  const displayTitle = title ?? video.title;

  return (
    <Modal open={open} onClose={onClose} size="lg">
      <Modal.Header title={displayTitle} onClose={onClose} />
      <Modal.Body>
        {video.description ? (
          <Box mb="sm">
            <Text color="secondary">{video.description}</Text>
          </Box>
        ) : null}
        {hosted ? (
          <VideoPlayer sources={hosted.sources} posterUrl={hosted.posterUrl} title={video.title} />
        ) : embedSrc ? (
          <Box className={shellChrome.videoFrame}>
            <IframeBox
              src={`${embedSrc}?rel=0`}
              title={video.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className={shellChrome.videoIframe}
            />
          </Box>
        ) : video.youtubeUrl ? (
          <Box padding="lg" textAlign="center">
            <Link href={video.youtubeUrl} target="_blank" rel="noopener noreferrer">
              Watch on YouTube
            </Link>
          </Box>
        ) : (
          <Box padding="lg" textAlign="center">
            <Text color="secondary">This video is not available right now.</Text>
          </Box>
        )}
      </Modal.Body>
    </Modal>
  );
}
