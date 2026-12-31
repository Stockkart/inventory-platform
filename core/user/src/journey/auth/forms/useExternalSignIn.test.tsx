import { act } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { useExternalSignIn } from './useExternalSignIn';

const device = vi.hoisted(() => ({ externalSignIn: true }));
vi.mock('@inventory-platform/device', () => ({ getDevice: () => device }));

function Probe() {
  return useExternalSignIn() ? 'google' : 'email-only';
}

describe('useExternalSignIn', () => {
  it('renders the browser answer on the server, whatever the host', () => {
    device.externalSignIn = false;
    expect(renderToString(<Probe />)).toContain('google');
  });

  it('hydrates the server HTML without a mismatch, then follows the desktop device', async () => {
    device.externalSignIn = true;
    const html = renderToString(<Probe />);
    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.appendChild(container);

    device.externalSignIn = false;
    const errors = vi.fn();
    await act(async () => {
      hydrateRoot(container, <Probe />, { onRecoverableError: errors });
    });
    expect(errors).not.toHaveBeenCalled();
    expect(container.textContent).toBe('email-only');
  });
});
