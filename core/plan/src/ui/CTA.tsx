import { useNavigate } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { Button, MarketingCtaBand } from '@inventory-platform/ui-kit';

export function CTA() {
  const navigate = useNavigate();
  return (
    <MarketingCtaBand
      title="Run your whole business from one place"
      lead="Start with a free trial, then pick the plan that fits."
      actions={
        <Button
          variant="brand"
          size="lg"
          onClick={() => navigate('/plans')}
          rightIcon={<ChevronRight size={20} />}
        >
          Start Free Trial
        </Button>
      }
    />
  );
}
