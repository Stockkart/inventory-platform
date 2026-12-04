import { useEffect, useState } from 'react';
import { getDevice, type UpdateStatus } from '@inventory-platform/device';
import { Alert, Button, Inline, Text } from '@inventory-platform/ui-kit';

/**
 * One-line bar at the top of the dashboard when the desktop app has a newer version ready.
 * Renders nothing on hosts without self-updates (the web) and while nothing is ready, so no
 * screen pays for it. Not a modal: the user keeps working and restarts when it suits.
 */
export function UpdateNotice() {
  const status = useDeviceUpdateStatus();
  const updates = getDevice().updates;
  if (!updates || !status) return null;

  if (status.state === 'ready') {
    return (
      <Alert variant="info" role="status">
        <Inline align="center" justify="between" gap="md">
          <Text as="span">
            StockKart {status.version} is ready. It installs when the app restarts.
          </Text>
          <Button variant="solid" size="sm" onClick={() => updates.install()}>
            Restart to update
          </Button>
        </Inline>
      </Alert>
    );
  }

  if (status.state === 'download-link') {
    return (
      <Alert variant="info" role="status">
        <Inline align="center" justify="between" gap="md">
          <Text as="span">StockKart {status.version} is available.</Text>
          <Button variant="outline" size="sm" onClick={() => updates.openDownload()}>
            Download
          </Button>
        </Inline>
      </Alert>
    );
  }

  return null;
}

/** Current self-update status of the host, or null where the host has no updater. */
export function useDeviceUpdateStatus(): UpdateStatus | null {
  const [status, setStatus] = useState<UpdateStatus | null>(null);
  useEffect(() => {
    const updates = getDevice().updates;
    if (!updates) return;
    return updates.onStatus(setStatus);
  }, []);
  return status;
}
