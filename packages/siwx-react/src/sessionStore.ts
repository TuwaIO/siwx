/**
 * @file Zustand session store for @tuwaio/siwx-react.
 * Manages the complete CAIP-122 authentication lifecycle client-side,
 * completely independent of any backend or SDK (e.g., Quasar).
 */

import { getBrowserStorage } from '@tuwaio/orbit-core';
import type { ParsedSiwxMessage, SiwxStatus } from '@tuwaio/siwx-core';
import type { Draft } from 'immer';
import { create, type StoreApi, type UseBoundStore } from 'zustand';
import {
  createJSONStorage,
  persist,
  type PersistOptions,
  type PersistStorage,
  type StateStorage,
  type StorageValue,
} from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

/**
 * Client-side view of a verified SIWX session. The JSON returned by the `verify` and `session` endpoints of
 * `@tuwaio/siwx-server/next` has these fields. It is display state only, never proof of identity.
 */
export interface SiwxClientSession {
  /** The verified CAIP-10 blockchain address. */
  address: string;
  /** The CAIP-2 chain ID the session is bound to. */
  chainId: string;
  /** ISO 8601 datetime when the session was issued. */
  issuedAt: string;
  /** ISO 8601 datetime when the session expires, if set. */
  expirationTime?: string;
  /** The domain the session was issued for. */
  domain: string;
}

/**
 * State of {@link useSiwxSessionStore}.
 */
export interface SiwxSessionState {
  /** Current sign-in status. Starts as `idle`. */
  status: SiwxStatus;
  /** The verified session. Set when `status` becomes `authenticated`; cleared by `reset`. */
  session: SiwxClientSession | null;
  /** The last error message. Set when `status` is `error`; cleared by the other actions. */
  error: string | null;
}

/**
 * Actions of {@link useSiwxSessionStore}. {@link useSiwx} calls them for you; call them directly only to drive
 * a custom sign-in flow.
 */
export interface SiwxSessionActions {
  /**
   * Sets the store into the `building` state (getting the nonce and building the message).
   * Call this when a sign-in starts.
   */
  setBuilding: () => void;

  /**
   * Sets the store into the `signing` state.
   * Call this before triggering the wallet sign request.
   */
  setSigning: () => void;

  /**
   * Sets the store into the `verifying` state.
   * Call this after the user has signed but before server verification.
   */
  setVerifying: () => void;

  /**
   * Sets the store to `authenticated` and stores `address`, `chainId`, `issuedAt`, `expirationTime` and `domain` of
   * the message as the session.
   * @param parsed - The verified CAIP-122 message.
   */
  setAuthenticated: (parsed: ParsedSiwxMessage) => void;

  /**
   * Sets the store to `error` with a message. The current `session` is kept.
   * @param error - Human-readable error description.
   */
  setError: (error: string) => void;

  /**
   * Resets the store to `idle` and clears the session and error. Does not call the server; clear the server session
   * cookie separately (for example `DELETE /api/siwx/session`).
   */
  reset: () => void;
}

/**
 * State and actions of {@link useSiwxSessionStore}.
 *
 * @internal
 */
export type SiwxSessionStore = SiwxSessionState & SiwxSessionActions;

const INITIAL_STATE: SiwxSessionState = {
  status: 'idle',
  session: null,
  error: null,
};

/** `localStorage` key of the persisted session. */
const SESSION_STORAGE_KEY = 'siwx-react:session';

/** Monotonic generation counter incremented by every new signIn attempt and every reset(). */
let authAttemptGeneration = 0;

/**
 * Starts a new sign-in attempt generation, superseding any earlier in-flight sign-in.
 * @internal
 */
export function beginAuthAttempt(): number {
  authAttemptGeneration += 1;
  return authAttemptGeneration;
}

/**
 * Checks whether a sign-in attempt is still current (neither superseded by a newer signIn nor cancelled by reset).
 * @internal
 */
export function isCurrentAuthAttempt(attemptId: number): boolean {
  return attemptId === authAttemptGeneration;
}

/** Storage used when `localStorage` is unavailable (server rendering, blocked storage): stores nothing. */
const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

/**
 * Returns `localStorage`, or a storage that keeps nothing when it cannot be used.
 * @internal
 */
function getSessionStorage(): StateStorage {
  return getBrowserStorage() ?? noopStorage;
}

/**
 * Checks that a persisted value is a complete session that has not expired.
 * @internal
 */
function isRestorableSession(value: unknown): value is SiwxClientSession {
  if (!value || typeof value !== 'object') return false;
  const { address, chainId, domain, issuedAt, expirationTime } = value as Record<string, unknown>;
  if ([address, chainId, domain, issuedAt].some((field) => typeof field !== 'string')) return false;
  if (expirationTime === undefined) return true;
  if (typeof expirationTime !== 'string') return false;
  const expiresAt = Date.parse(expirationTime);
  return !Number.isNaN(expiresAt) && expiresAt > Date.now();
}

/** Part of the state that is saved to storage. */
type PersistedSession = Pick<SiwxSessionState, 'session'>;

const jsonStorage = createJSONStorage<PersistedSession>(getSessionStorage);

/**
 * Removes a stored session that cannot be restored (expired or incomplete), so an expired sign-in is not kept in the
 * browser after the page reads it.
 * @internal
 */
function withoutStaleSession(
  name: string,
  stored: StorageValue<PersistedSession> | null,
): StorageValue<PersistedSession> | null {
  const session = stored?.state?.session;
  if (session && !isRestorableSession(session)) {
    jsonStorage?.removeItem(name);
    return null;
  }
  return stored;
}

/**
 * Saves the session where the browser has room for it. A storage that is full must not stop a sign-in or a sign-out, and
 * the session saved before goes then: the next page load would show its account as the one signed in. Without a session
 * nothing is kept: every change of the store is written, and an empty record would stay with everyone who has signed
 * out, or whom a page only asked to forget an earlier sign-in.
 * @internal
 */
function saveSession(name: string, value: StorageValue<PersistedSession>): void {
  if (!value.state.session) {
    jsonStorage?.removeItem(name);
    return;
  }
  try {
    jsonStorage?.setItem(name, value);
  } catch {
    jsonStorage?.removeItem(name);
  }
}

/** Whether a wallet is being asked for a sign-in the server has not heard of, or has said no to it. @internal */
let isOnlyAsked = false;

/**
 * Persist storage that ignores intermediate writes until the stored session has been restored, so that an early
 * `setError` or `setBuilding` cannot erase it. Explicit `reset()` clears storage directly.
 *
 * Nor does it write while a wallet is asked for another sign-in: until a signature reaches the server, the person is signed
 * in there as before, maybe since in another tab, whose record this one does not know.
 * @internal
 */
const sessionPersistStorage: PersistStorage<PersistedSession> = {
  getItem: (name) => {
    const value = jsonStorage?.getItem(name) ?? null;
    return value && 'then' in value
      ? value.then((stored) => withoutStaleSession(name, stored))
      : withoutStaleSession(name, value);
  },
  setItem: (name, value) => {
    const { status } = useSiwxSessionStore.getState();
    // An error is of what came before it
    if (status !== 'error') isOnlyAsked = status === 'building' || status === 'signing';
    if (!isOnlyAsked && useSiwxSessionStore.persist.hasHydrated()) saveSession(name, value);
  },
  removeItem: (name) => jsonStorage?.removeItem(name),
};

/**
 * Zustand store (with the `immer` and `persist` middlewares) that holds the client-side SIWX sign-in state. Use it
 * as a hook, optionally with a selector: `useSiwxSessionStore((state) => state.session)`.
 *
 * @remarks
 * The authenticated session is saved to `localStorage` under the key `siwx-react:session` and cleared by `reset`.
 * It is restored after a page reload when {@link useSiwx} or {@link useSiwxSession} first mounts (not during
 * server rendering, so there is no hydration mismatch), unless its `expirationTime` has passed: an expired or
 * incomplete stored session is removed from `localStorage` then. Outside React call
 * `useSiwxSessionStore.persist.rehydrate()`. Only the session is saved, never the status of a sign-in in progress, and
 * while nobody is signed in the key is not there at all. While a wallet is asked for another sign-in, and when it says
 * no, the saved session stays: the server still has it. It goes once the signature is sent for verification. In a browser
 * whose storage is full or blocked the session lasts until the page is reloaded.
 *
 * The store is a module-level singleton shared by every component, and it is UI state only: servers must verify
 * the session cookie, never trust this store.
 */
export const useSiwxSessionStore: UseBoundStore<
  // Written out, the type holds with every zustand 5 and immer 10 or 11. Left to the compiler, it names what only their
  // newest releases have, and an app on an older one reads an error in this package, or `any` in place of the state
  Omit<StoreApi<SiwxSessionStore>, 'setState'> & {
    setState(
      next: SiwxSessionStore | Partial<SiwxSessionStore> | ((state: Draft<SiwxSessionStore>) => void),
      shouldReplace?: false,
    ): void;
    setState(next: SiwxSessionStore | ((state: Draft<SiwxSessionStore>) => void), shouldReplace: true): void;
    persist: {
      setOptions: (options: Partial<PersistOptions<SiwxSessionStore, Pick<SiwxSessionState, 'session'>>>) => void;
      clearStorage: () => void;
      rehydrate: () => Promise<void>;
      hasHydrated: () => boolean;
      onHydrate: (fn: (state: SiwxSessionStore) => void) => () => void;
      onFinishHydration: (fn: (state: SiwxSessionStore) => void) => () => void;
      getOptions: () => Partial<PersistOptions<SiwxSessionStore, Pick<SiwxSessionState, 'session'>>>;
    };
  }
> = create<SiwxSessionStore>()(
  persist(
    immer((set) => ({
      ...INITIAL_STATE,

      setBuilding: () =>
        set((state) => {
          state.status = 'building';
          state.error = null;
        }),

      setSigning: () =>
        set((state) => {
          state.status = 'signing';
          state.error = null;
        }),

      setVerifying: () =>
        set((state) => {
          state.status = 'verifying';
          state.error = null;
        }),

      setAuthenticated: (parsed: ParsedSiwxMessage) => {
        const nextSession: SiwxClientSession = {
          address: parsed.address,
          chainId: parsed.chainId,
          issuedAt: parsed.issuedAt,
          expirationTime: parsed.expirationTime,
          domain: parsed.domain,
        };
        set((state) => {
          state.status = 'authenticated';
          state.error = null;
          state.session = nextSession;
        });
        // Persist directly if setAuthenticated runs before hydration completes, since sessionPersistStorage
        // ignores pre-hydration writes; otherwise a reload would resurrect an older stored session.
        if (!useSiwxSessionStore.persist.hasHydrated()) {
          saveSession(SESSION_STORAGE_KEY, { state: { session: nextSession }, version: 0 });
        }
      },

      setError: (error: string) =>
        set((state) => {
          state.status = 'error';
          state.error = error;
        }),

      reset: () => {
        // Invalidate any in-flight signIn attempts and remove persisted storage even before hydration completes
        // so a signed-out session can never resurrect on a subsequent rehydrate().
        authAttemptGeneration += 1;
        jsonStorage?.removeItem(SESSION_STORAGE_KEY);
        set((state) => {
          state.status = 'idle';
          state.session = null;
          state.error = null;
        });
      },
    })),
    {
      name: SESSION_STORAGE_KEY,
      storage: sessionPersistStorage,
      // Persist only a verified session, never a sign-in in progress.
      partialize: (state) => ({ session: state.status === 'authenticated' ? state.session : null }),
      // Restore a stored session only into an idle store, and only while unexpired.
      merge: (persisted, current) => {
        const session = (persisted as Partial<SiwxSessionState> | undefined)?.session;
        if (current.status !== 'idle' || !isRestorableSession(session)) return current;
        return { ...current, status: 'authenticated', session, error: null };
      },
      // Hydrated after mount by the hooks, so server and first client render match.
      skipHydration: true,
    },
  ),
);

/**
 * Restores the persisted session once per page load. Called by the hooks after mount.
 * Side effect: reads `localStorage` and may set the store to `authenticated`.
 * @internal
 */
export function restorePersistedSession(): void {
  if (!useSiwxSessionStore.persist.hasHydrated()) {
    void useSiwxSessionStore.persist.rehydrate();
  }
}
