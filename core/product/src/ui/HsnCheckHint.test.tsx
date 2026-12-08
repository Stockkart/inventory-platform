import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { HsnGstRates } from '@inventory-platform/product/types';
import { HsnCheckHint } from './HsnCheckHint';

// Some jsdom builds have no Web Storage; the api client, imported by the query hooks, reads
// localStorage on import.
vi.hoisted(() => {
  const memory = (): Storage => {
    const data = new Map<string, string>();
    return {
      get length() {
        return data.size;
      },
      clear: () => data.clear(),
      getItem: (k: string) => data.get(k) ?? null,
      key: (i: number) => [...data.keys()][i] ?? null,
      removeItem: (k: string) => void data.delete(k),
      setItem: (k: string, v: string) => void data.set(k, String(v)),
    };
  };
  Object.defineProperty(globalThis, 'localStorage', { value: memory(), configurable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: memory(), configurable: true });
});

const api = vi.hoisted(() => ({ hsnGstRates: vi.fn() }));
vi.mock('../api/product.api', () => ({ productApi: api }));
vi.mock('@inventory-platform/session', () => ({
  useNotify: { success: vi.fn(), error: vi.fn() },
  useShopCapabilitiesStore: { getState: () => ({}) },
}));

/**
 * The server decides whether an HSN is in the GST list; the hint only says what it answered,
 * and stays quiet until there is a heading (four digits) to ask about.
 */
function answer(overrides: Partial<HsnGstRates>): HsnGstRates {
  return {
    hsn: '30049099',
    matchedHsn: '30049099',
    rates: [],
    ref: null,
    known: true,
    description: null,
    ...overrides,
  };
}

function mount(hsn: string | null | undefined) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <HsnCheckHint hsn={hsn} id="hsn-check" />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  api.hsnGstRates.mockReset();
});

describe('HsnCheckHint', () => {
  it('flags a code the server does not find in the GST HSN list', async () => {
    api.hsnGstRates.mockResolvedValue(
      answer({ hsn: '30049009', matchedHsn: '3004', known: false, description: null }),
    );
    mount('30049009');
    expect(await screen.findByRole('alert')).toHaveTextContent('Not in GST HSN list');
    expect(api.hsnGstRates).toHaveBeenCalledWith('30049009');
  });

  it('shows the official description of a known code, with the full text on hover', async () => {
    const description = 'Other medicaments put up in measured doses, for retail sale';
    api.hsnGstRates.mockResolvedValue(answer({ known: true, description }));
    mount('30049099');
    const line = await screen.findByText(description);
    expect(line).toHaveAttribute('title', description);
    expect(line).toHaveAttribute('id', 'hsn-check');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows nothing and asks nothing for an empty or short HSN', async () => {
    const empty = mount('');
    const short = mount('300');
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(api.hsnGstRates).not.toHaveBeenCalled();
    expect(empty.container).toBeEmptyDOMElement();
    expect(short.container).toBeEmptyDOMElement();
  });

  it('shows nothing while the answer is on its way', async () => {
    api.hsnGstRates.mockReturnValue(new Promise(() => undefined));
    const { container } = mount('30049099');
    await waitFor(() => expect(api.hsnGstRates).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it('says nothing when an older API leaves `known` out', async () => {
    api.hsnGstRates.mockResolvedValue({ hsn: '3004', matchedHsn: '3004', rates: [], ref: null });
    const { container } = mount('3004');
    await waitFor(() => expect(api.hsnGstRates).toHaveBeenCalled());
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(container).toBeEmptyDOMElement();
  });
});
