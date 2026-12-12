// Feature: guided-tour, R2.3 / D3: the seen list on the signed-in user.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '../model/auth.types.js';

const api = vi.hoisted(() => ({
  markGuideSeen: vi.fn(),
  getCurrentUser: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
}));
vi.mock('../api/auth.api', () => ({ authApi: api }));
vi.mock('../api/users.api', () => ({ usersApi: { setActiveShop: vi.fn() } }));
vi.mock('@inventory-platform/api-client', () => ({
  apiClient: { setToken: vi.fn(), setShopId: vi.fn(), getShopId: vi.fn(() => 'shop-1') },
}));

const user = (seenGuides?: string[]): User => ({
  userId: 'u1',
  role: 'OWNER',
  shopId: 'shop-1',
  seenGuides,
});

/** A fresh store per test: the "once per app load" memory lives in the module. */
async function freshStore() {
  vi.resetModules();
  const { useAuthStore } = await import('./useAuthStore');
  return useAuthStore;
}

/** As after a page reload: the user comes from browser storage, not from the server. */
async function restored(seenGuides?: string[]) {
  const store = await freshStore();
  store.setState({ user: user(seenGuides), token: 't', isAuthenticated: true });
  return store;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('markGuideSeen', () => {
  it('shows as seen at once and keeps the list the server answers', async () => {
    const store = await restored(['product-entry']);
    let answer: (list: string[]) => void = () => undefined;
    api.markGuideSeen.mockReturnValue(new Promise<string[]>((resolve) => (answer = resolve)));

    const saving = store.getState().markGuideSeen('scan-sell');
    expect(store.getState().user?.seenGuides).toEqual(['product-entry', 'scan-sell']);

    answer(['product-entry', 'scan-sell', 'from-another-device']);
    await saving;
    expect(api.markGuideSeen).toHaveBeenCalledWith('scan-sell');
    expect(store.getState().user?.seenGuides).toEqual([
      'product-entry',
      'scan-sell',
      'from-another-device',
    ]);
  });

  it('takes it back when the save fails, and never throws', async () => {
    const store = await restored(['product-entry']);
    api.markGuideSeen.mockRejectedValue(new Error('offline'));

    await expect(store.getState().markGuideSeen('scan-sell')).resolves.toBeUndefined();

    expect(store.getState().user?.seenGuides).toEqual(['product-entry']);
  });

  it('does not call the server for an id that is already seen, or when signed out', async () => {
    const store = await restored(['scan-sell']);
    await store.getState().markGuideSeen('scan-sell');
    store.setState({ user: null, isAuthenticated: false });
    await store.getState().markGuideSeen('scan-sell');

    expect(api.markGuideSeen).not.toHaveBeenCalled();
  });

  it('works for a user stored before the feature existed (no list yet)', async () => {
    const store = await restored(undefined);
    api.markGuideSeen.mockResolvedValue(['scan-sell']);

    await store.getState().markGuideSeen('scan-sell');

    expect(store.getState().user?.seenGuides).toEqual(['scan-sell']);
  });

  it('a failed save does not write into another user who signed in meanwhile', async () => {
    const store = await restored([]);
    let fail: (e: Error) => void = () => undefined;
    api.markGuideSeen.mockReturnValue(new Promise<string[]>((_, reject) => (fail = reject)));
    const saving = store.getState().markGuideSeen('scan-sell');
    store.setState({ user: { ...user(['scan-sell']), userId: 'u2' } });

    fail(new Error('offline'));
    await saving;

    expect(store.getState().user).toMatchObject({ userId: 'u2', seenGuides: ['scan-sell'] });
  });
});

describe('refreshSeenGuides', () => {
  it('re-reads the account once per app load and keeps the rest of the user as stored', async () => {
    const store = await restored([]);
    api.getCurrentUser.mockResolvedValue({ ...user(['scan-sell']), name: 'Changed elsewhere' });

    const [first, second] = await Promise.all([
      store.getState().refreshSeenGuides(),
      store.getState().refreshSeenGuides(),
    ]);
    const third = await store.getState().refreshSeenGuides();

    expect(first).toEqual(['scan-sell']);
    expect(second).toEqual(['scan-sell']);
    expect(third).toEqual(['scan-sell']);
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(store.getState().user?.seenGuides).toEqual(['scan-sell']);
    // only the list is taken over
    expect(store.getState().user?.name).toBeUndefined();
    expect(store.getState().isAuthenticated).toBe(true);
  });

  it('keeps what was marked here while the answer was on its way', async () => {
    const store = await restored([]);
    let answer: (u: User) => void = () => undefined;
    api.getCurrentUser.mockReturnValue(new Promise<User>((resolve) => (answer = resolve)));
    api.markGuideSeen.mockResolvedValue(['product-entry']);

    const reading = store.getState().refreshSeenGuides();
    await store.getState().markGuideSeen('product-entry');
    answer(user(['scan-sell']));

    expect(await reading).toEqual(['scan-sell', 'product-entry']);
  });

  it('answers "not known" against an older server, without asking again', async () => {
    const store = await restored(undefined);
    api.getCurrentUser.mockResolvedValue(user(undefined));

    expect(await store.getState().refreshSeenGuides()).toBeNull();
    expect(await store.getState().refreshSeenGuides()).toBeNull();

    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(store.getState().user?.seenGuides).toBeUndefined();
  });

  it('answers "not known" when the request fails, and never signs the user out', async () => {
    const store = await restored([]);
    api.getCurrentUser.mockRejectedValue(new Error('offline'));

    expect(await store.getState().refreshSeenGuides()).toBeNull();

    expect(store.getState().isAuthenticated).toBe(true);
    expect(store.getState().user?.userId).toBe('u1');
  });

  it('answers "not known" when signed out, without a request', async () => {
    const store = await freshStore();

    expect(await store.getState().refreshSeenGuides()).toBeNull();
    expect(api.getCurrentUser).not.toHaveBeenCalled();
  });

  it('makes no request right after signing in: the login answer is fresh', async () => {
    const store = await freshStore();
    api.login.mockResolvedValue({ accessToken: 't', user: user(['scan-sell']) });
    await store.getState().login({ email: 'a@x.com', password: 'p' });

    expect(await store.getState().refreshSeenGuides()).toEqual(['scan-sell']);
    expect(api.getCurrentUser).not.toHaveBeenCalled();
  });

  it('asks again for the next user after a sign-out', async () => {
    const store = await restored([]);
    api.getCurrentUser.mockResolvedValue(user(['scan-sell']));
    await store.getState().refreshSeenGuides();
    store.getState().clearSession();
    store.setState({ user: { ...user([]), userId: 'u2' }, token: 't2', isAuthenticated: true });
    api.getCurrentUser.mockResolvedValue({ ...user(['product-entry']), userId: 'u2' });

    expect(await store.getState().refreshSeenGuides()).toEqual(['product-entry']);
    expect(api.getCurrentUser).toHaveBeenCalledTimes(2);
  });
});
