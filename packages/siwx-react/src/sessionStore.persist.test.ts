// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const STORAGE_KEY = 'siwx-react:session';

const SESSION = {
  address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
  chainId: 'eip155:1',
  domain: 'app.tuwa.io',
  issuedAt: '2026-08-06T08:00:00.000Z',
  expirationTime: '2099-01-01T00:00:00.000Z',
};

/** Loads a fresh copy of the store module, as after a page reload. */
async function loadStore() {
  vi.resetModules();
  return (await import('./sessionStore')).useSiwxSessionStore;
}

function storeSession(session: object | null) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { session }, version: 0 }));
}

function readStoredSession() {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? (JSON.parse(raw) as { state: { session: unknown } }).state.session : undefined;
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

// A browser that blocks site data throws on reaching `window.localStorage`, so the store must load and keep working
// for the page, with nothing saved
it('works with nothing saved when the browser blocks storage', async () => {
  vi.resetModules();
  const realLocalStorage = Object.getOwnPropertyDescriptor(window, 'localStorage');
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    get: () => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    },
  });
  try {
    const { useSiwxSessionStore: store } = await import('./sessionStore');
    expect(store.getState().session).toBeNull();
    expect(() => store.getState().reset()).not.toThrow();
    await expect(store.persist.rehydrate()).resolves.toBeUndefined();
    expect(store.getState().session).toBeNull();
  } finally {
    if (realLocalStorage) Object.defineProperty(window, 'localStorage', realLocalStorage);
    else delete (window as { localStorage?: Storage }).localStorage;
    vi.resetModules();
  }
});

describe('a browser storage without room', () => {
  const MESSAGE = {
    ...SESSION,
    chainId: 'eip155:1',
    uri: 'https://app.tuwa.io',
    version: '1',
    nonce: 'a4f3b2c1d0e5f678',
  } as const;
  const OLDER = { ...SESSION, address: 'eip155:1:0x52908400098527886E0F7030069857D2E4169EE7' };

  const fillStorage = () =>
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    });

  it.each(['restored', 'not restored yet'])('takes every step of a sign-in and a sign-out: %s', async (state) => {
    const store = await loadStore();
    if (state === 'restored') await store.persist.rehydrate();
    fillStorage();

    store.getState().setBuilding();
    store.getState().setSigning();
    store.getState().setVerifying();
    expect(store.getState().status).toBe('verifying');
    store.getState().setAuthenticated(MESSAGE);
    expect(store.getState()).toMatchObject({ status: 'authenticated', session: { address: SESSION.address } });
    store.getState().setError('refused');
    expect(store.getState()).toMatchObject({ status: 'error', error: 'refused' });
    store.getState().reset();
    expect(store.getState()).toMatchObject({ status: 'idle', session: null });
  });

  // What stays there is what the next page load shows as signed in
  it.each(['restored', 'not restored yet'])('keeps no earlier session of another account: %s', async (state) => {
    storeSession(OLDER);
    const store = await loadStore();
    if (state === 'restored') await store.persist.rehydrate();
    fillStorage();

    store.getState().setAuthenticated(MESSAGE);
    expect(readStoredSession()).toBeUndefined();

    const afterReload = await loadStore();
    await afterReload.persist.rehydrate();
    expect(afterReload.getState().session).toBeNull();
  });
});

describe('useSiwxSessionStore persistence', () => {
  it('does not read storage before it is rehydrated', async () => {
    storeSession(SESSION);
    const store = await loadStore();

    expect(store.getState().status).toBe('idle');
    expect(store.getState().session).toBeNull();
  });

  it('restores a stored session that has not expired', async () => {
    storeSession(SESSION);
    const store = await loadStore();

    await store.persist.rehydrate();

    expect(store.getState().status).toBe('authenticated');
    expect(store.getState().session).toEqual(SESSION);
  });

  // The person has pressed Sign in: a session of an earlier visit over it would show them signed in before they signed
  it.each(['setBuilding', 'setSigning', 'setVerifying'] as const)(
    'does not restore a session over a sign-in that has begun: %s',
    async (step) => {
      storeSession(SESSION);
      const store = await loadStore();
      store.getState()[step]();
      const { status } = store.getState();

      await store.persist.rehydrate();

      expect(status).not.toBe('idle');
      expect(store.getState()).toMatchObject({ status, session: null });
    },
  );

  it('does not restore an expired session', async () => {
    storeSession({ ...SESSION, expirationTime: '2020-01-01T00:00:00.000Z' });
    const store = await loadStore();

    await store.persist.rehydrate();

    expect(store.getState().status).toBe('idle');
    expect(store.getState().session).toBeNull();
  });

  // An expired sign-in lets nobody in and still names the wallet: it leaves the browser with the next read
  it('removes an expired or incomplete session from storage when it reads it', async () => {
    storeSession({ ...SESSION, expirationTime: '2020-01-01T00:00:00.000Z' });
    await (await loadStore()).persist.rehydrate();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

    storeSession({ address: SESSION.address });
    await (await loadStore()).persist.rehydrate();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('clears the stored session when reset is called before rehydration so it does not resurrect', async () => {
    storeSession(SESSION);
    const store = await loadStore();

    store.getState().reset();
    expect(readStoredSession()).toBeUndefined();

    await store.persist.rehydrate();
    expect(store.getState().status).toBe('idle');
    expect(store.getState().session).toBeNull();
  });

  it('saves only an authenticated session and clears it on reset', async () => {
    const store = await loadStore();
    await store.persist.rehydrate();

    store.getState().setBuilding();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

    store.getState().setAuthenticated({
      ...SESSION,
      chainId: 'eip155:1',
      uri: 'https://app.tuwa.io',
      version: '1',
      nonce: 'a4f3b2c1d0e5f678',
    });
    expect(readStoredSession()).toEqual(SESSION);

    store.getState().reset();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  // An app that clears the session of an earlier visit on every page load calls `reset` for a visitor who never signed
  // in: a record without a session told nothing and stayed in the browser for good
  it.each(['reset', 'setBuilding', 'setSigning', 'setVerifying', 'setError'] as const)(
    'leaves no record in the browser while nobody is signed in: %s',
    async (step) => {
      const store = await loadStore();
      await store.persist.rehydrate();

      store.getState()[step]('refused');

      expect(localStorage).toHaveLength(0);
    },
  );

  // Until a signature reaches the server, the person is signed in there as before
  describe('while a wallet is asked for another sign-in', () => {
    const OTHER = { ...SESSION, address: 'eip155:1:0x2222222222222222222222222222222222222222' };
    const signedIn = async () => {
      storeSession(SESSION);
      const store = await loadStore();
      await store.persist.rehydrate();
      expect(store.getState().status).toBe('authenticated');
      return store.getState();
    };

    // A reload meanwhile, or another tab, shows them signed in
    it('keeps the session, also when the wallet says no', async () => {
      const store = await signedIn();

      store.setBuilding();
      expect(readStoredSession()).toEqual(SESSION);
      store.setSigning();
      expect(readStoredSession()).toEqual(SESSION);
      store.setError('User rejected the request.');
      expect(readStoredSession()).toEqual(SESSION);
    });

    it('leaves the session alone that another tab has signed in meanwhile', async () => {
      const store = await signedIn();

      storeSession(OTHER);
      store.setBuilding();
      store.setSigning();
      store.setError('User rejected the request.');

      expect(readStoredSession()).toEqual(OTHER);
    });

    // The server may have another session by then, and the answer of this page never come
    it('takes the session away once the signature is sent, and a refusal does not bring it back', async () => {
      const store = await signedIn();

      store.setBuilding();
      store.setSigning();
      store.setVerifying();
      expect(localStorage).toHaveLength(0);
      store.setError('refused');
      expect(localStorage).toHaveLength(0);
    });
  });

  it('takes the session away with an error of no sign-in, as when the app finds the session over', async () => {
    storeSession(SESSION);
    const store = await loadStore();
    await store.persist.rehydrate();

    store.getState().setError('The session is over');

    expect(localStorage).toHaveLength(0);
  });

  // An error that comes before the page has read what is kept (a wallet that answers at once) says nothing of it
  it('leaves the kept session alone until it has been read', async () => {
    storeSession(SESSION);
    const store = await loadStore();

    store.getState().setError('refused');

    expect(store.persist.hasHydrated()).toBe(false);
    expect(readStoredSession()).toEqual(SESSION);
  });

  it('persists setAuthenticated called before rehydration so reload never resurrects an older stored session', async () => {
    const olderSession = {
      ...SESSION,
      address: 'eip155:1:0x1111111111111111111111111111111111111111',
    };
    const newerSession = {
      ...SESSION,
      address: 'eip155:1:0x2222222222222222222222222222222222222222',
    };
    storeSession(olderSession);

    const store = await loadStore();
    expect(store.persist.hasHydrated()).toBe(false);

    // Authenticate before rehydrate() completes
    store.getState().setAuthenticated({
      ...newerSession,
      chainId: 'eip155:1',
      uri: 'https://app.tuwa.io',
      version: '1',
      nonce: 'new_nonce_123456',
    });

    // Storage must already hold the new session even before rehydrate() runs
    expect(readStoredSession()).toEqual(newerSession);

    await store.persist.rehydrate();
    expect(store.getState().session).toEqual(newerSession);
    expect(readStoredSession()).toEqual(newerSession);

    // Simulate a full page reload and verify the newer session is restored, not the older one
    const reloaded = await loadStore();
    await reloaded.persist.rehydrate();
    expect(reloaded.getState().status).toBe('authenticated');
    expect(reloaded.getState().session).toEqual(newerSession);
  });
});
