import { HydratedRouter } from 'react-router/dom';
import { startTransition, StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { installDevice } from '@inventory-platform/device';
import { createDesktopDevice } from '../src/renderer/device-desktop';

// Tell the shared code what this host can do before anything renders (platform/device).
installDevice(createDesktopDevice());

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <HydratedRouter />
    </StrictMode>,
  );
});
