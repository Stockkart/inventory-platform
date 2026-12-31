/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest';
import { useToastStore } from '@inventory-platform/session';
import { keepToastOffLayers } from './keepToastOffLayers';

const TIP = 'Press Ctrl+Shift+F for full screen';
const messages = () => useToastStore.getState().toasts.map((t) => t.message);
const openLayer = () => {
  const layer = document.createElement('div');
  layer.setAttribute('data-page-layer', '');
  document.body.appendChild(layer);
  return layer;
};

describe('keepToastOffLayers (cafe-dine-in-ux F8)', () => {
  afterEach(() => {
    useToastStore.getState().clearAll();
    document.body.innerHTML = '';
  });

  it('a tip raised while a layer is open is taken away; other toasts stay', () => {
    openLayer();
    const stop = keepToastOffLayers(TIP);
    useToastStore.getState().show({ type: 'info', message: TIP });
    useToastStore.getState().show({ type: 'success', message: 'T3 sent to kitchen' });
    expect(messages()).toEqual(['T3 sent to kitchen']);
    stop();
  });

  it('a layer that opens while the tip is on screen takes it away', async () => {
    const stop = keepToastOffLayers(TIP);
    useToastStore.getState().show({ type: 'info', message: TIP });
    expect(messages()).toEqual([TIP]);
    openLayer();
    // MutationObserver callbacks run as a microtask.
    await Promise.resolve();
    expect(messages()).toEqual([]);
    stop();
  });

  it('with no layer the tip stays', () => {
    const stop = keepToastOffLayers(TIP);
    useToastStore.getState().show({ type: 'info', message: TIP });
    expect(messages()).toEqual([TIP]);
    stop();
  });
});
