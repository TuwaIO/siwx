// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SIGN_IN_INTERRUPTED, useSiwx, useSiwxSession } from './index';
import { useSiwxSessionStore } from './sessionStore';

beforeEach(() => {
  localStorage.clear();
  useSiwxSessionStore.getState().reset();
});

describe('useSiwxSession()', () => {
  it('returns default unauthenticated session state initially', () => {
    const { result } = renderHook(() => useSiwxSession());

    expect(result.current.status).toBe('idle');
    expect(result.current.session).toBeNull();
    expect(result.current.error).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('returns isAuthenticated: true when session is authenticated', () => {
    act(() => {
      useSiwxSessionStore.getState().setAuthenticated({
        domain: 'app.tuwa.io',
        address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
        uri: 'https://app.tuwa.io',
        version: '1',
        chainId: 'eip155:1',
        nonce: 'a4f3b2c1d0e5f678',
        issuedAt: '2026-08-06T08:00:00.000Z',
      });
    });

    const { result } = renderHook(() => useSiwxSession());

    expect(result.current.status).toBe('authenticated');
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.session?.address).toBe('eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B');
  });
});

describe('useSiwx()', () => {
  it('signs in and out in a browser whose storage is full', async () => {
    const { result } = renderHook(() => useSiwx());
    const fullStorage = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    });
    const address = 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B';
    const onSuccess = vi.fn();
    const onError = vi.fn();

    try {
      await act(() =>
        result.current.signIn({
          signer: async () => '0xsignature',
          verifier: async () => ({
            domain: 'app.tuwa.io',
            address,
            chainId: 'eip155:1',
            issuedAt: '2026-08-06T08:00:00.000Z',
          }),
          fields: { domain: 'app.tuwa.io', address, uri: 'https://app.tuwa.io', chainId: 'eip155:1' },
          onSuccess,
          onError,
        }),
      );
      expect(onError).not.toHaveBeenCalled();
      expect(onSuccess).toHaveBeenCalledWith(expect.objectContaining({ address }));
      expect(useSiwxSessionStore.getState().status).toBe('authenticated');

      act(() => result.current.signOut());
      expect(useSiwxSessionStore.getState()).toMatchObject({ status: 'idle', session: null });
    } finally {
      fullStorage.mockRestore();
    }
  });

  it('orchestrates complete sign-in flow successfully: build -> sign -> verify -> setAuthenticated', async () => {
    const mockSigner = vi.fn().mockResolvedValue('0xsignature123');
    const mockVerifier = vi.fn().mockResolvedValue({
      domain: 'app.tuwa.io',
      address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
      chainId: 'eip155:1',
      issuedAt: '2026-08-06T08:00:00.000Z',
    });

    const { result: siwxHook } = renderHook(() => useSiwx());
    const { result: sessionHook } = renderHook(() => useSiwxSession());

    await act(async () => {
      await siwxHook.current.signIn({
        signer: mockSigner,
        verifier: mockVerifier,
        fields: {
          domain: 'app.tuwa.io',
          address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
          uri: 'https://app.tuwa.io',
          chainId: 'eip155:1',
        },
      });
    });

    expect(mockSigner).toHaveBeenCalledTimes(1);
    expect(mockVerifier).toHaveBeenCalledTimes(1);

    expect(sessionHook.current.status).toBe('authenticated');
    expect(sessionHook.current.isAuthenticated).toBe(true);
    expect(sessionHook.current.session?.address).toBe('eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B');
  });

  it('sets error state when signer fails', async () => {
    const mockSigner = vi.fn().mockRejectedValue(new Error('User rejected request'));
    const mockVerifier = vi.fn();

    const { result: siwxHook } = renderHook(() => useSiwx());
    const { result: sessionHook } = renderHook(() => useSiwxSession());

    await act(async () => {
      await siwxHook.current.signIn({
        signer: mockSigner,
        verifier: mockVerifier,
        fields: {
          domain: 'app.tuwa.io',
          address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
          uri: 'https://app.tuwa.io',
          chainId: 'eip155:1',
        },
      });
    });

    expect(mockVerifier).not.toHaveBeenCalled();
    expect(sessionHook.current.status).toBe('error');
    expect(sessionHook.current.error).toBe('User rejected request');
  });

  it('sets error state when verifier returns null', async () => {
    const mockSigner = vi.fn().mockResolvedValue('0xsignature123');
    const mockVerifier = vi.fn().mockResolvedValue(null);

    const { result: siwxHook } = renderHook(() => useSiwx());
    const { result: sessionHook } = renderHook(() => useSiwxSession());

    await act(async () => {
      await siwxHook.current.signIn({
        signer: mockSigner,
        verifier: mockVerifier,
        fields: {
          domain: 'app.tuwa.io',
          address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
          uri: 'https://app.tuwa.io',
          chainId: 'eip155:1',
        },
      });
    });

    expect(sessionHook.current.status).toBe('error');
    expect(sessionHook.current.error).toContain('Backend verification failed');
  });

  it('clears session state when signOut is called', async () => {
    act(() => {
      useSiwxSessionStore.getState().setAuthenticated({
        domain: 'app.tuwa.io',
        address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
        uri: 'https://app.tuwa.io',
        version: '1',
        chainId: 'eip155:1',
        nonce: 'a4f3b2c1d0e5f678',
        issuedAt: '2026-08-06T08:00:00.000Z',
      });
    });

    const { result: siwxHook } = renderHook(() => useSiwx());
    const { result: sessionHook } = renderHook(() => useSiwxSession());

    act(() => {
      siwxHook.current.signOut();
    });

    expect(sessionHook.current.status).toBe('idle');
    expect(sessionHook.current.isAuthenticated).toBe(false);
    expect(sessionHook.current.session).toBeNull();
  });

  it('moves through building, signing and verifying before authenticated', async () => {
    const statuses: string[] = [];
    const unsubscribe = useSiwxSessionStore.subscribe((state) => statuses.push(state.status));
    const getNonce = vi.fn(() => {
      expect(useSiwxSessionStore.getState().status).toBe('building');
      return 'a4f3b2c1d0e5f678';
    });

    const { result: siwxHook } = renderHook(() => useSiwx());

    await act(async () => {
      await siwxHook.current.signIn({
        signer: vi.fn().mockResolvedValue('0xsignature123'),
        verifier: vi.fn().mockResolvedValue({
          domain: 'app.tuwa.io',
          address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
          chainId: 'eip155:1',
          issuedAt: '2026-08-06T08:00:00.000Z',
        }),
        getNonce,
        fields: {
          domain: 'app.tuwa.io',
          address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
          uri: 'https://app.tuwa.io',
          chainId: 'eip155:1',
        },
      });
    });
    unsubscribe();

    expect(getNonce).toHaveBeenCalledTimes(1);
    expect(statuses.filter((status, i) => status !== statuses[i - 1])).toEqual([
      'building',
      'signing',
      'verifying',
      'authenticated',
    ]);
  });

  it('ignores a stale signIn completion after signOut is called mid-flight', async () => {
    let resolveVerifier!: (session: { domain: string; address: string; chainId: string; issuedAt: string }) => void;
    const onSuccess = vi.fn();

    const { result: siwxHook } = renderHook(() => useSiwx());
    const { result: sessionHook } = renderHook(() => useSiwxSession());

    const signInPromise = siwxHook.current.signIn({
      signer: vi.fn().mockResolvedValue('0xsignature123'),
      verifier: () =>
        new Promise((resolve) => {
          resolveVerifier = resolve;
        }),
      fields: {
        domain: 'app.tuwa.io',
        address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
        uri: 'https://app.tuwa.io',
        chainId: 'eip155:1',
      },
      onSuccess,
    });

    await act(async () => {
      await Promise.resolve();
      siwxHook.current.signOut();
    });

    await act(async () => {
      resolveVerifier({
        domain: 'app.tuwa.io',
        address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
        chainId: 'eip155:1',
        issuedAt: '2026-08-06T08:00:00.000Z',
      });
      await signInPromise;
    });

    expect(sessionHook.current.status).toBe('idle');
    expect(sessionHook.current.session).toBeNull();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('ignores an older concurrent signIn when a newer signIn succeeds', async () => {
    const addressA = 'eip155:1:0x1111111111111111111111111111111111111111';
    const addressB = 'eip155:1:0x2222222222222222222222222222222222222222';
    let resolveFirstVerifier!: (session: {
      domain: string;
      address: string;
      chainId: string;
      issuedAt: string;
    }) => void;
    const onSuccessA = vi.fn();
    const onSuccessB = vi.fn();

    const { result: siwxHook } = renderHook(() => useSiwx());
    const { result: sessionHook } = renderHook(() => useSiwxSession());

    const firstPromise = siwxHook.current.signIn({
      signer: vi.fn().mockResolvedValue('0xsigA'),
      verifier: () =>
        new Promise((resolve) => {
          resolveFirstVerifier = resolve;
        }),
      fields: {
        domain: 'app.tuwa.io',
        address: addressA,
        uri: 'https://app.tuwa.io',
        chainId: 'eip155:1',
      },
      onSuccess: onSuccessA,
    });

    await act(async () => {
      await Promise.resolve();
      await siwxHook.current.signIn({
        signer: vi.fn().mockResolvedValue('0xsigB'),
        verifier: vi.fn().mockResolvedValue({
          domain: 'app.tuwa.io',
          address: addressB,
          chainId: 'eip155:1',
          issuedAt: '2026-08-06T08:00:00.000Z',
        }),
        fields: {
          domain: 'app.tuwa.io',
          address: addressB,
          uri: 'https://app.tuwa.io',
          chainId: 'eip155:1',
        },
        onSuccess: onSuccessB,
      });
    });

    await act(async () => {
      resolveFirstVerifier({
        domain: 'app.tuwa.io',
        address: addressA,
        chainId: 'eip155:1',
        issuedAt: '2026-08-06T08:00:00.000Z',
      });
      await firstPromise;
    });

    expect(sessionHook.current.status).toBe('authenticated');
    expect(sessionHook.current.session?.address).toBe(addressB);
    expect(onSuccessA).not.toHaveBeenCalled();
    expect(onSuccessB).toHaveBeenCalledTimes(1);
  });

  // Whoever started a sign-in waits for one of its callbacks: a connect window that heard neither stayed on "Confirm in
  // your wallet" for good. The store belongs to what interrupted the sign-in, and stays as that has left it
  describe('tells the caller of a sign-in that it was interrupted', () => {
    const account = 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B';
    const session = {
      domain: 'app.tuwa.io',
      address: account,
      chainId: 'eip155:1',
      issuedAt: '2026-08-06T08:00:00.000Z',
    };
    const fields = {
      domain: 'app.tuwa.io',
      address: account,
      uri: 'https://app.tuwa.io',
      chainId: 'eip155:1' as const,
    };

    /** A step of the sign-in that waits until the test lets it end. */
    function step<T>() {
      let resolve!: (value: T) => void;
      let reject!: (error: Error) => void;
      const promise = new Promise<T>((onResolve, onReject) => {
        resolve = onResolve;
        reject = onReject;
      });
      return { promise, resolve, reject };
    }

    it.each([
      ['while the nonce is on its way', 'nonce', false],
      ['while the wallet asks for the signature', 'signature', false],
      ['while the server verifies', 'verification', false],
      ['when the wallet refuses after it', 'signature', true],
      ['when the server fails after it', 'verification', true],
    ] as const)('%s', async (_, waitsAt, fails) => {
      const nonce = step<string>();
      const signature = step<string>();
      const verification = step<typeof session>();
      const steps = { nonce, signature, verification };
      if (waitsAt !== 'nonce') nonce.resolve('abcdefgh12345678');
      if (waitsAt === 'verification') signature.resolve('0xsignature');
      const signer = vi.fn(() => signature.promise);
      const verifier = vi.fn(() => verification.promise);
      const onSuccess = vi.fn();
      const onError = vi.fn();

      const { result: siwx } = renderHook(() => useSiwx());
      const { result: current } = renderHook(() => useSiwxSession());
      const signingIn = siwx.current.signIn({
        signer,
        verifier,
        getNonce: () => nonce.promise,
        fields,
        onSuccess,
        onError,
      });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
        siwx.current.signOut();
      });
      await act(async () => {
        if (fails) steps[waitsAt].reject(new Error('It failed.'));
        nonce.resolve('abcdefgh12345678');
        signature.resolve('0xsignature');
        verification.resolve(session);
        await signingIn;
      });

      expect(onSuccess).not.toHaveBeenCalled();
      expect(onError).toHaveBeenCalledTimes(1);
      expect(onError).toHaveBeenCalledWith(SIGN_IN_INTERRUPTED);
      expect(current.current).toMatchObject({ status: 'idle', session: null, error: null });
      // Nobody is asked for more than they were asked for when the sign-in was interrupted
      expect(signer).toHaveBeenCalledTimes(waitsAt === 'nonce' ? 0 : 1);
      expect(verifier).toHaveBeenCalledTimes(waitsAt === 'verification' ? 1 : 0);
    });

    it('by a newer sign-in, which goes on', async () => {
      const verification = step<typeof session>();
      const older = { onSuccess: vi.fn(), onError: vi.fn() };
      const newer = { onSuccess: vi.fn(), onError: vi.fn() };
      const { result: siwx } = renderHook(() => useSiwx());
      const { result: current } = renderHook(() => useSiwxSession());

      const signingIn = siwx.current.signIn({
        signer: async () => '0xolder',
        verifier: () => verification.promise,
        fields,
        ...older,
      });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
        await siwx.current.signIn({ signer: async () => '0xnewer', verifier: async () => session, fields, ...newer });
        verification.resolve(session);
        await signingIn;
      });

      expect(older.onError).toHaveBeenCalledWith(SIGN_IN_INTERRUPTED);
      expect(older.onSuccess).not.toHaveBeenCalled();
      expect(newer.onSuccess).toHaveBeenCalledTimes(1);
      expect(newer.onError).not.toHaveBeenCalled();
      expect(current.current).toMatchObject({ status: 'authenticated', error: null });
    });
  });

  it('rejects a verifier session whose address or chainId does not match the requested fields', async () => {
    const onError = vi.fn();
    const { result: siwxHook } = renderHook(() => useSiwx());
    const { result: sessionHook } = renderHook(() => useSiwxSession());

    await act(async () => {
      await siwxHook.current.signIn({
        signer: vi.fn().mockResolvedValue('0xsignature123'),
        verifier: vi.fn().mockResolvedValue({
          domain: 'app.tuwa.io',
          address: 'eip155:1:0x9999999999999999999999999999999999999999',
          chainId: 'eip155:1',
          issuedAt: '2026-08-06T08:00:00.000Z',
        }),
        fields: {
          domain: 'app.tuwa.io',
          address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
          uri: 'https://app.tuwa.io',
          chainId: 'eip155:1',
        },
        onError,
      });
    });

    expect(sessionHook.current.status).toBe('error');
    expect(sessionHook.current.session).toBeNull();
    expect(onError).toHaveBeenCalledTimes(1);
  });
});
