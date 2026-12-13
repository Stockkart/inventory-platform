import { useEffect, useState } from 'react';
import { CircleHelp, Clock, Compass, ExternalLink, Play, X } from 'lucide-react';
import {
  Alert,
  Box,
  Button,
  Drawer,
  IconButton,
  Inline,
  Link,
  Spinner,
  Text,
  shellChrome,
} from '@inventory-platform/ui-kit';
import { useVerticalSchemaStore } from '@inventory-platform/session';
import { resourcesApi } from '../api/resources.api';
import type { TutorialResourceResponse } from '@inventory-platform/shell/types';
import { HelpVideoModal, formatVideoDuration, isHostedVideo } from './HelpVideoModal';
import { requestPageGuideStart, useActivePageGuide } from '@inventory-platform/routing';

type ContextualHelpPanelProps = {
  open: boolean;
  onClose: () => void;
  currentPath: string;
  pageLabel: string;
};

/** How long the panel waits for the shop's vertical before asking for videos without it. */
export const VERTICAL_LOOKUP_TIMEOUT_MS = 1500;

/**
 * The active shop's vertical id (e.g. `grocery`, `cafe`), so cafes are not shown retail videos
 * on pages they share. Comes from the shop schema most pages have already loaded; if it is not
 * ready within {@link VERTICAL_LOOKUP_TIMEOUT_MS} (or fails), null, and the server returns every
 * video for the page rather than leaving the panel waiting.
 */
async function activeShopVertical(): Promise<string | null> {
  const lookup = useVerticalSchemaStore
    .getState()
    .fetchShopSchema('regular')
    .then((schema) => schema?.verticalId ?? null)
    .catch(() => null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), VERTICAL_LOOKUP_TIMEOUT_MS);
  });
  try {
    return await Promise.race([lookup, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export function ContextualHelpPanel({
  open,
  onClose,
  currentPath,
  pageLabel,
}: ContextualHelpPanelProps) {
  const [videos, setVideos] = useState<TutorialResourceResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<TutorialResourceResponse | null>(null);
  // The open page's tour, if it has one (see pageGuides.ts).
  const pageGuide = useActivePageGuide();

  const startPageGuide = () => {
    onClose();
    // After the panel has closed and handed the cursor back, so the tour starts from a settled page.
    window.setTimeout(requestPageGuideStart, 0);
  };

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    activeShopVertical()
      .then((vertical) => resourcesApi.listForRoute(currentPath, vertical))
      .then((list) => {
        if (!cancelled) setVideos(list);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Could not load help videos');
          setVideos([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, currentPath]);

  useEffect(() => {
    if (!open) {
      setSelectedVideo(null);
    }
  }, [open]);

  if (!open) return null;

  return (
    <>
      <Drawer
        open={open}
        side="right"
        labelledBy="contextual-help-title"
        onClose={selectedVideo ? undefined : onClose}
      >
        <Box className={shellChrome.helpPanel}>
          <Box className={shellChrome.helpPanelHeader}>
            <Box className={shellChrome.helpPanelHeaderMain}>
              <Box className={shellChrome.helpPanelIcon} aria-hidden>
                <CircleHelp size={20} strokeWidth={1.75} />
              </Box>
              <Box minWidth="0">
                <Text as="p" className={shellChrome.helpPanelEyebrow}>
                  Page help
                </Text>
                <Text as="h2" id="contextual-help-title" className={shellChrome.helpPanelTitle}>
                  {pageLabel}
                </Text>
              </Box>
            </Box>
            <IconButton label="Close help" onClick={onClose}>
              <X size={18} />
            </IconButton>
          </Box>

          <Box className={shellChrome.helpPanelBody}>
            {pageGuide ? (
              <Box className={shellChrome.helpVideoCard}>
                <Box minWidth="0" flex="1">
                  <Text as="p" className={shellChrome.helpVideoTitle}>
                    New to this page?
                  </Text>
                  <Text as="p" className={shellChrome.helpVideoDesc}>
                    A short tour of this page, one step at a time.
                  </Text>
                </Box>
                <Box className={shellChrome.helpVideoActions}>
                  <Button
                    type="button"
                    size="sm"
                    leftIcon={<Compass size={15} aria-hidden />}
                    onClick={startPageGuide}
                  >
                    Show me around
                  </Button>
                </Box>
              </Box>
            ) : null}

            {loading ? (
              <Inline gap="sm" align="center">
                <Spinner size="sm" aria-hidden />
                <Text color="secondary" variant="caption">
                  Loading tutorials…
                </Text>
              </Inline>
            ) : null}

            {error ? <Alert variant="danger">{error}</Alert> : null}

            {!loading && !error && videos.length === 0 ? (
              <Box className={shellChrome.helpEmpty}>
                <Box className={shellChrome.helpEmptyIcon} aria-hidden>
                  <Play size={18} strokeWidth={1.75} />
                </Box>
                <Text as="p" className={shellChrome.helpEmptyTitle}>
                  No tutorials yet
                </Text>
                <Text as="p" className={shellChrome.helpEmptyHint}>
                  Nothing is mapped to this page. Check the home page overview, or ask an admin to
                  add a tutorial.
                </Text>
              </Box>
            ) : null}

            {!loading && !error && videos.length > 0 ? (
              <Box className={shellChrome.helpVideoList}>
                {videos.map((video) => (
                  <Box key={video.id} className={shellChrome.helpVideoCard}>
                    <Box minWidth="0" flex="1">
                      <Text as="p" className={shellChrome.helpVideoTitle}>
                        {video.title}
                      </Text>
                      {video.description ? (
                        <Text as="p" className={shellChrome.helpVideoDesc}>
                          {video.description}
                        </Text>
                      ) : null}
                      {formatVideoDuration(video.media?.durationSec) ? (
                        <Inline gap="xs" align="center">
                          <Clock size={13} aria-hidden />
                          <Text variant="caption" color="secondary">
                            {formatVideoDuration(video.media?.durationSec)}
                          </Text>
                        </Inline>
                      ) : null}
                    </Box>
                    <Box className={shellChrome.helpVideoActions}>
                      <Button
                        type="button"
                        size="sm"
                        leftIcon={<Play size={15} aria-hidden />}
                        onClick={() => setSelectedVideo(video)}
                      >
                        Watch
                      </Button>
                      {!isHostedVideo(video) && video.youtubeUrl ? (
                        <Link
                          href={video.youtubeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${video.title} on YouTube`}
                          className={shellChrome.helpExternalLink}
                        >
                          <ExternalLink size={15} aria-hidden />
                        </Link>
                      ) : null}
                    </Box>
                  </Box>
                ))}
              </Box>
            ) : null}
          </Box>
        </Box>
      </Drawer>

      <HelpVideoModal
        video={selectedVideo}
        open={Boolean(selectedVideo)}
        onClose={() => setSelectedVideo(null)}
      />
    </>
  );
}
