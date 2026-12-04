import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ChevronRight, Play } from 'lucide-react';
import { resourcesApi } from '@inventory-platform/shell/api';
import type { TutorialResourceResponse } from '@inventory-platform/shell/types';
import { YouTubeHelpModal } from '@inventory-platform/shell';
import { Button, MarketingHero } from '@inventory-platform/ui-kit';

/** Dashboard of a demo shop (sample data, no real customer), one per theme. */
const screenshot = {
  light: '/assets/home/dashboard-light.webp',
  dark: '/assets/home/dashboard-dark.webp',
  alt: 'StockKart dashboard showing today’s revenue, orders and low-stock items',
  width: 2600,
  height: 1640,
};

const DEMO_VIDEO_KEY = 'stockkart-overview';

export function Hero() {
  const [demoVideo, setDemoVideo] = useState<TutorialResourceResponse | null>(null);
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const navigate = useNavigate();

  const handleWatchDemo = async () => {
    if (demoVideo) {
      setDemoOpen(true);
      return;
    }
    setDemoLoading(true);
    try {
      const video = await resourcesApi.getByKey(DEMO_VIDEO_KEY);
      setDemoVideo(video);
      setDemoOpen(true);
    } catch {
      try {
        const fallback = await resourcesApi.getByKey('demo');
        setDemoVideo(fallback);
        setDemoOpen(true);
      } catch {
        window.open('https://www.youtube.com', '_blank', 'noopener,noreferrer');
      }
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <>
      <MarketingHero
        screenshot={screenshot}
        headline="Inventory that scales with your business"
        support="Everything you need to manage stock, sales, and operations in one place."
        actions={
          <>
            <Button
              variant="brand"
              size="lg"
              onClick={() => navigate('/plans')}
              rightIcon={<ChevronRight size={20} />}
            >
              Start Free Trial
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => void handleWatchDemo()}
              disabled={demoLoading}
              leftIcon={<Play size={18} />}
            >
              {demoLoading ? 'Loading…' : 'Watch Demo'}
            </Button>
          </>
        }
      />
      <YouTubeHelpModal
        video={demoVideo}
        open={demoOpen}
        onClose={() => setDemoOpen(false)}
        title={demoVideo?.title ?? 'StockKart demo'}
      />
    </>
  );
}
