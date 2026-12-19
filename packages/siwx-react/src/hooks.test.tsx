// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useSiwx, useSiwxSession } from './hooks';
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
