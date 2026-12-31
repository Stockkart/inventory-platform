import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, RouterProvider, createMemoryRouter } from 'react-router';
import type { ShopDetailResponse } from '../model/shop.types';
import { ProfilePage } from '../pages/ProfilePage';
import { PROFILE_TABS, ProfileTabPanel, ProfileTabs, orderProfileTabs } from './ProfileTabs';
import {
  registerProfileTab,
  unregisterProfileTab,
  useProfileTabExtensions,
  type ProfileTabExtension,
} from './profileTabRegistry';

const shopsApiMock = vi.hoisted(() => ({
  getActiveShop: vi.fn(),
  updateActiveShop: vi.fn(),
  getInvoiceSettings: vi.fn(async () => ({})),
}));
vi.mock('../api/shops.api', () => ({ shopsApi: shopsApiMock }));

// Feature: barcode-label-layout, Requirement 5.1: "Barcode labels" tab sits right after "Invoice layout"

const render_ = () => null;

function ext(id: string, label: string, after?: ProfileTabExtension['after']): ProfileTabExtension {
  return { id, label, render: render_, after };
}

const ids = (tabs: { id: string }[]) => tabs.map((tab) => tab.id);

describe('orderProfileTabs', () => {
  it('returns only built-in tabs when there are no extensions', () => {
    expect(ids(orderProfileTabs([]))).toEqual(PROFILE_TABS.map((tab) => tab.id));
  });

  it('places an extension immediately after its `after` anchor', () => {
    const tabs = orderProfileTabs([ext('labels', 'Barcode labels', 'invoice')]);
    const result = ids(tabs);
    expect(result).toEqual(['shop', 'numbering', 'invoice', 'labels']);
    expect(result.indexOf('labels')).toBe(result.indexOf('invoice') + 1);
    expect(tabs.find((tab) => tab.id === 'labels')?.label).toBe('Barcode labels');
  });

  it('inserts between built-ins when anchored to a middle tab', () => {
    expect(ids(orderProfileTabs([ext('x', 'X', 'shop')]))).toEqual([
      'shop',
      'x',
      'numbering',
      'invoice',
    ]);
  });

  it('puts extensions with a missing or unknown anchor last', () => {
    const tabs = orderProfileTabs([
      ext('noAnchor', 'No anchor'),
      // Unknown anchor is a runtime-only case; the type restricts it to built-in ids.
      ext('unknownAnchor', 'Unknown anchor', 'nope' as ProfileTabExtension['after']),
      ext('labels', 'Barcode labels', 'invoice'),
    ]);
    expect(ids(tabs)).toEqual([
      'shop',
      'numbering',
      'invoice',
      'labels',
      'noAnchor',
      'unknownAnchor',
    ]);
  });

  it('keeps registration order among extensions sharing an anchor', () => {
    const tabs = orderProfileTabs([
      ext('a', 'A', 'invoice'),
      ext('b', 'B', 'invoice'),
      ext('c', 'C', 'invoice'),
    ]);
    expect(ids(tabs)).toEqual(['shop', 'numbering', 'invoice', 'a', 'b', 'c']);
  });
});

describe('ProfileTabs with a registered extension', () => {
  afterEach(() => {
    act(() => unregisterProfileTab('labels'));
  });

  it('renders "Barcode labels" directly after "Invoice layout" and reports clicks', () => {
    registerProfileTab(ext('labels', 'Barcode labels', 'invoice'));
    const onTabChange = vi.fn();

    render(<ProfileTabs activeTab="shop" onTabChange={onTabChange} />);

    const labels = screen.getAllByRole('tab').map((el) => el.textContent?.trim());
    expect(labels).toEqual(['Shop', 'Invoice numbering', 'Invoice layout', 'Barcode labels']);
    expect(labels.indexOf('Barcode labels')).toBe(labels.indexOf('Invoice layout') + 1);

    fireEvent.click(screen.getByRole('tab', { name: 'Barcode labels' }));
    expect(onTabChange).toHaveBeenCalledWith('labels');
  });

  it('marks the extension tab selected when it is active', () => {
    registerProfileTab(ext('labels', 'Barcode labels', 'invoice'));

    render(<ProfileTabs activeTab="labels" onTabChange={vi.fn()} />);

    expect(screen.getByRole('tab', { name: 'Barcode labels' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tab', { name: 'Invoice layout' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
  });

  it('hides an extension tab whose useVisible says no', () => {
    registerProfileTab({ ...ext('labels', 'Barcode labels', 'invoice'), useVisible: () => false });

    render(<ProfileTabs activeTab="shop" onTabChange={vi.fn()} />);

    expect(screen.queryByRole('tab', { name: 'Barcode labels' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(PROFILE_TABS.length);
  });

  it('shows an extension tab whose useVisible says yes', () => {
    registerProfileTab({ ...ext('labels', 'Barcode labels', 'invoice'), useVisible: () => true });

    render(<ProfileTabs activeTab="shop" onTabChange={vi.fn()} />);

    expect(screen.getByRole('tab', { name: 'Barcode labels' })).toBeInTheDocument();
  });

  it('re-renders when an extension is registered after mount', () => {
    render(<ProfileTabs activeTab="shop" onTabChange={vi.fn()} />);
    expect(screen.queryByRole('tab', { name: 'Barcode labels' })).not.toBeInTheDocument();

    act(() => {
      registerProfileTab(ext('labels', 'Barcode labels', 'invoice'));
    });

    expect(screen.getByRole('tab', { name: 'Barcode labels' })).toBeInTheDocument();
  });
});

describe('useProfileTabExtensions', () => {
  afterEach(() => {
    act(() => unregisterProfileTab('labels'));
  });

  it('exposes registered extensions and updates on register/unregister', () => {
    const { result } = renderHook(() => useProfileTabExtensions());
    expect(result.current.some((e) => e.id === 'labels')).toBe(false);

    act(() => {
      registerProfileTab(ext('labels', 'Barcode labels', 'invoice'));
    });
    expect(result.current.find((e) => e.id === 'labels')?.after).toBe('invoice');

    act(() => {
      unregisterProfileTab('labels');
    });
    expect(result.current.some((e) => e.id === 'labels')).toBe(false);
  });

  it('replaces an extension registered twice with the same id', () => {
    const { result } = renderHook(() => useProfileTabExtensions());

    act(() => {
      registerProfileTab(ext('labels', 'First', 'invoice'));
      registerProfileTab(ext('labels', 'Second', 'invoice'));
    });

    const matches = result.current.filter((e) => e.id === 'labels');
    expect(matches).toHaveLength(1);
    expect(matches[0]?.label).toBe('Second');
  });
});

describe('ProfileTabPanel', () => {
  it('renders an ungated extension', () => {
    render(
      <ProfileTabPanel
        extension={{ id: 'labels', label: 'Barcode labels', render: () => 'Labels body' }}
        onHidden={vi.fn()}
      />,
    );
    expect(screen.getByText('Labels body')).toBeInTheDocument();
  });

  it('renders nothing and calls onHidden when useVisible says no', () => {
    const onHidden = vi.fn();
    const body = vi.fn(() => 'Rules body');
    render(
      <ProfileTabPanel
        extension={{ id: 'rate-rules', label: 'Rate rules', render: body, useVisible: () => false }}
        onHidden={onHidden}
      />,
    );
    expect(screen.queryByText('Rules body')).not.toBeInTheDocument();
    expect(body).not.toHaveBeenCalled();
    expect(onHidden).toHaveBeenCalledTimes(1);
  });
});

describe('ProfilePage deep link to a hidden tab', () => {
  afterEach(() => {
    act(() => unregisterProfileTab('rate-rules'));
  });

  it('?tab=rate-rules on a shop where the tab is hidden (cafe) falls back to the Shop tab', async () => {
    const shop: ShopDetailResponse = { shopId: 'shop-1', name: 'Cafe One', verticalId: 'cafe' };
    shopsApiMock.getActiveShop.mockResolvedValue(shop);
    registerProfileTab({
      id: 'rate-rules',
      label: 'Rate rules',
      after: 'invoice',
      render: () => 'Rate rules body',
      useVisible: () => false,
    });

    render(
      <MemoryRouter initialEntries={['/dashboard/profile?tab=rate-rules']}>
        <ProfilePage />
      </MemoryRouter>,
    );

    const shopTab = await screen.findByRole('tab', { name: 'Shop' });
    await waitFor(() => expect(shopTab).toHaveAttribute('aria-selected', 'true'));
    expect(screen.getByText('Cafe One')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Rate rules' })).not.toBeInTheDocument();
    expect(screen.queryByText('Rate rules body')).not.toBeInTheDocument();
  });
});

describe('ProfilePage of an HR-only shop', () => {
  const shop: ShopDetailResponse = {
    shopId: 'shop-1',
    name: 'HR Desk',
    verticalId: 'hr',
    dlNo: 'DL-OLD',
    location: {
      primaryAddress: '1 Road',
      state: 'Goa',
      city: 'Panaji',
      pin: '403001',
      country: 'IND',
    },
  };
  const registered = ['labels', 'hr', 'appearance'];

  beforeEach(() => {
    shopsApiMock.getActiveShop.mockResolvedValue(shop);
    registerProfileTab(ext('labels', 'Barcode labels', 'invoice'));
    registerProfileTab({ ...ext('hr', 'HR'), render: () => 'HR body', hrShops: true });
    registerProfileTab({ ...ext('appearance', 'Appearance'), hrShops: true });
  });
  afterEach(() => {
    act(() => registered.forEach(unregisterProfileTab));
  });

  function renderAt(url: string) {
    const router = createMemoryRouter([{ path: '/dashboard/profile', element: <ProfilePage /> }], {
      initialEntries: [url],
    });
    render(<RouterProvider router={router} />);
    return router;
  }
  const selected = () => screen.getByRole('tab', { selected: true }).textContent;

  it('has the Shop, HR and Appearance tabs only', async () => {
    renderAt('/dashboard/profile');
    await screen.findByRole('tab', { name: 'Shop' });
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
      'Shop',
      'HR',
      'Appearance',
    ]);
  });

  it.each(['invoice', 'numbering', 'labels'])('?tab=%s falls back to Shop', async (tab) => {
    renderAt(`/dashboard/profile?tab=${tab}`);
    await screen.findByRole('tab', { name: 'Shop' });
    expect(selected()).toBe('Shop');
    expect(screen.getByRole('heading', { name: 'HR Desk' })).toBeInTheDocument();
  });

  it('follows a link to another tab while the page is open, not a section change', async () => {
    const router = renderAt('/dashboard/profile?tab=hr');
    expect(await screen.findByText('HR body')).toBeInTheDocument();
    await act(() => router.navigate('/dashboard/profile?tab=shop'));
    expect(selected()).toBe('Shop');
    fireEvent.click(screen.getByRole('tab', { name: 'HR' }));
    await act(() =>
      router.navigate('/dashboard/profile?tab=shop&hrSection=leave', { replace: true }),
    );
    expect(selected()).toBe('HR');
  });

  it('writes a clicked tab to the address, so Back returns to it', async () => {
    const router = renderAt('/dashboard/profile?hrSection=leave');
    await screen.findByRole('tab', { name: 'Shop' });
    fireEvent.click(screen.getByRole('tab', { name: 'HR' }));
    await waitFor(() => expect(router.state.location.search).toBe('?hrSection=leave&tab=hr'));
    expect(router.state.historyAction).toBe('REPLACE');
    // a link inside the tab
    await act(() => router.navigate('/dashboard/profile?tab=shop'));
    expect(selected()).toBe('Shop');
    await act(() => router.navigate(-1));
    expect(selected()).toBe('HR');
  });

  it('shows no selling details and saves only the tagline and address', async () => {
    shopsApiMock.updateActiveShop.mockResolvedValue(shop);
    renderAt('/dashboard/profile');
    await screen.findByRole('tab', { name: 'Shop' });
    expect(screen.getByText('GSTIN')).toBeInTheDocument();
    expect(screen.getByText('HR only')).toBeInTheDocument();
    for (const label of ['Type', 'DL No', 'FSSAI']) {
      expect(screen.queryByText(label)).not.toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(shopsApiMock.updateActiveShop).toHaveBeenCalled());
    expect(JSON.parse(JSON.stringify(shopsApiMock.updateActiveShop.mock.calls[0][0]))).toEqual({
      location: shop.location,
    });
  });
});
