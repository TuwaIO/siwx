/**
 * Next.js App Router route handlers, imported from `@tuwaio/siwx-server/next`.
 *
 * @module next
 */

import type { ParsedSiwxMessage, SiwxVerificationPolicy } from '@tuwaio/siwx-core';
import { generateNonce, parseMessage, validateMessage } from '@tuwaio/siwx-core';

import { assertTrustedOrigins, isCrossSiteRequest } from './crossSite';
import { assertSiwxJwtSettings, signSiwxJwt, siwxJwtSubject } from './jwt';
import { createSiwxJwks } from './jwtKeys';
import {
  createClearCookie,
  createSessionCookie,
  isStoredSessionValid,
  issueStatelessDemoNonce,
  parseCookie,
  signStatelessDemoSession,
  toSession,
  verifySiwxPayload,
  verifyStatelessDemoNonce,
  verifyStatelessDemoSession,
} from './server';
import type {
  CookieOptions,
  ServerVerifyOptions,
  SiwxJwtOptions,
  SiwxNonceStore,
  SiwxSessionStore,
  StatelessDemoLimits,
} from './types';

/** Lifetime of the challenge nonces issued by the `/nonce` routes, in seconds. */
const NONCE_TTL_SECONDS = 300;
/** Default cap on in-memory consumed nonces tracked by the stateless demo handler within a nonce window. */
const DEFAULT_MAX_DEMO_USED_NONCES = 10_000;
/** Standard JSON response headers for sensitive auth responses that must never be cached by browsers or proxies. */
const NO_STORE_JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
} as const;

/**
 * Policy of the route handlers: a `SiwxVerificationPolicy` of `@tuwaio/siwx-core` that names the domain of your pages.
 */
export interface SiwxHandlerPolicy extends SiwxVerificationPolicy {
  /**
   * The domain of the pages that sign in here, one or several: the host with its port, as `location.host` gives it on
   * the page. The handler accepts a message signed for these domains only, and is not created without one.
   * @example "app.example.com"
   * @example ["app.example.com", "localhost:3000"]
   */
  expectedDomain: string | string[];
}

/**
 * Options of {@link createSiwxApiHandler}.
 */
export interface SiwxApiHandlerOptions {
  /**
   * Durable session store shared by every server instance (your Redis or database implementation;
   * `MemorySiwxSessionStore` in development and tests).
   */
  sessionStore: SiwxSessionStore;

  /**
   * Durable single-use nonce store shared by every server instance (your Redis or database implementation;
   * `MemorySiwxNonceStore` in development and tests).
   */
  nonceStore: SiwxNonceStore;

  /**
   * Policy enforced by `POST /verify` (domain, URI, chains, timing). `expectedDomain` is required.
   */
  policy: SiwxHandlerPolicy;

  /**
   * Origins of other pages of yours that may sign in and out here, such as `https://admin.example.org`. A request that
   * opens or ends a session is refused with 403 when it comes from a page of another site (see `isCrossSiteRequest`):
   * the host of the request, `policy.expectedDomain` and the origin of `policy.expectedUri` are always yours, so this is
   * needed only when the pages are on a host none of them names.
   */
  trustedOrigins?: string[];

  /**
   * Attributes of the session cookie. `maxAge` is replaced by the session TTL.
   */
  cookieOptions?: CookieOptions;

  /**
   * Extra options of `verifySiwxPayload`, for example `publicClient` (a client, or a function of the chain number) for
   * smart contract wallets.
   */
  verifyOptions?: Omit<ServerVerifyOptions, 'policy' | 'usedNonces'>;

  /**
   * Longest session lifetime in seconds, used for the store record and the cookie `Max-Age`. Defaults to
   * `cookieOptions.maxAge`, then to 604800 (7 days). A session ends with the `expirationTime` of its message when that
   * comes first; `useSiwx` from `@tuwaio/siwx-react` sets it to 24 hours by default.
   */
  ttlSeconds?: number;
  /**
   * Enables `GET …/token` and `GET …/jwks`: a short-lived JWT for the signed-in wallet and the public keys that verify
   * it, for services that accept a sign-in only as a JWT (embedded wallet providers with custom authentication such as
   * Coinbase CDP, identity platforms, your own services). Without it both paths return 404.
   */
  jwt?: SiwxJwtOptions;
}

/**
 * Options of {@link createStatelessDemoSiwxHandler}.
 */
export interface StatelessDemoSiwxHandlerOptions {
  /**
   * Server-only HMAC secret of at least 32 characters. Never expose it to the browser. Rotating it invalidates every
   * issued token.
   */
  signingSecret: string;

  /**
   * Policy enforced by `POST /verify`. `expectedDomain` is required; for the demo profile set `requireExpirationTime`
   * and a short `maxSessionLifetimeSeconds` too.
   */
  policy: SiwxHandlerPolicy;

  /**
   * Origins of other pages of yours that may sign in and out here, such as `https://admin.example.org`. A request that
   * opens or ends a session is refused with 403 when it comes from a page of another site (see `isCrossSiteRequest`):
   * the host of the request, `policy.expectedDomain` and the origin of `policy.expectedUri` are always yours, so this is
   * needed only when the pages are on a host none of them names.
   */
  trustedOrigins?: string[];

  /**
   * Attributes of the session cookie. `maxAge` is replaced by the token TTL.
   */
  cookieOptions?: CookieOptions;

  /**
   * Request limits (maximum body size of `POST /verify`).
   */
  demoLimits?: StatelessDemoLimits;

  /**
   * Extra options of `verifySiwxPayload`, for example `publicClient` or `usedNonces`.
   */
  verifyOptions?: Omit<ServerVerifyOptions, 'policy'>;

  /**
   * Maximum token and cookie lifetime in seconds. Defaults to `cookieOptions.maxAge`, then to 1800 (30 minutes).
   * A session ends with the `expirationTime` of its message when that comes first.
   */
  ttlSeconds?: number;
}

/**
 * Refuses a handler that does not know the domain of its pages. A variable of the environment that is not set comes as
 * `undefined` or as an empty text, also inside a list.
 *
 * @param factory - The name of the function that creates the handler.
 * @param policy - The option as the app gave it.
 * @throws {Error} If `expectedDomain` is missing, or one of its domains is empty.
 */
function assertExpectedDomain(factory: string, policy: SiwxVerificationPolicy | undefined): void {
  const domains: unknown[] = [policy?.expectedDomain].flat();
  if (domains.length > 0 && domains.every((domain) => typeof domain === 'string' && domain.trim() !== '')) return;
  throw new Error(
    `[SIWX-SERVER] ${factory} requires \`policy.expectedDomain\`: the domain of the pages that sign in, such as "app.example.com" or "localhost:3000".`,
  );
}

/**
 * Reads the body of a request as text, no further than `maxBytes`: the sender may name no length, or a wrong one.
 *
 * @param req - The request.
 * @param maxBytes - The most bytes the body may take.
 * @returns The text, or `null` for a body larger than that.
 */
async function readBody(req: Request, maxBytes: number): Promise<string | null> {
  if (Number(req.headers.get('content-length')) > maxBytes) return null;
  if (!req.body) return req.text();

  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    // The rest stays unread and is not cancelled: a server that pushes the pieces as they come would throw on the next
    if (size > maxBytes) return null;
    text += decoder.decode(value, { stream: true });
  }
}

/**
 * Creates the SIWX route handlers of the durable (production) profile for a Next.js App Router catch-all route,
 * for example `app/api/siwx/[...siwx]/route.ts`. The action is taken from the last path segment:
 *
 * - `GET|POST …/nonce`: issues a nonce, stores it in `nonceStore` for 300 seconds and returns `{ nonce }`.
 * - `POST …/verify`: accepts a JSON `{ message, signature }` of up to 64 KB, runs `verifySiwxPayload` with the
 *   policy, consumes the nonce (so only nonces issued by `/nonce` are accepted, once), creates a session in
 *   `sessionStore`, sets the session ID as an `HttpOnly` cookie and returns the `SiwxSession` JSON.
 *   Responds 400 for a malformed body, 401 for a failed verification or nonce, 413 for a too large body.
 * - `GET …/session`: returns the stored session of the cookie, or `null` when there is none, it has expired or the
 *   policy does not allow its domain or chain any more.
 * - `DELETE …/session` or `POST …/logout`: revokes the session in the store and clears the cookie.
 * - `GET …/token` (with the `jwt` option): signs a JWT for the session of the cookie with `signSiwxJwt` and returns
 *   `{ token, expiresAt }` with `Cache-Control: no-store`. Responds 401 when there is no session or it has expired.
 *   The token expires after `jwt.ttlSeconds` (600 by default) and never after the session.
 * - `GET …/jwks` (with the `jwt` option): returns the JWKS of `jwt.signingKey` and `jwt.previousKeys` with
 *   `Cache-Control: public, max-age=300`. Give its URL to the services that verify the tokens.
 *
 * A request that opens or ends a session is answered 403 when a page of another site sent it (`isCrossSiteRequest`):
 * your pages are those on the host of the request, on `policy.expectedDomain`, on the origin of `policy.expectedUri` or
 * in `trustedOrigins`. Other paths return 404; unexpected errors are logged with `console.error` and return 500.
 *
 * @param options - Stores, policy, cookie, verification and JWT options.
 * @returns Route handlers to export as `GET`, `POST` and `DELETE`.
 * @throws {Error} If `sessionStore`, `nonceStore` or `policy.expectedDomain` is missing.
 * @throws {TypeError} If `jwt.issuer` is empty or an entry of `trustedOrigins` is no origin.
 * @throws {RangeError} If `jwt.ttlSeconds` is not an integer from 1 to 604800.
 *
 * @example
 * ```ts
 * // app/api/siwx/[...siwx]/route.ts
 * import { createSiwxApiHandler } from '@tuwaio/siwx-server/next';
 * import { sessionStore, nonceStore } from '@/lib/authStores';
 *
 * const handler = createSiwxApiHandler({
 *   sessionStore,
 *   nonceStore,
 *   policy: { expectedDomain: 'app.tuwa.io' },
 * });
 *
 * export const { GET, POST, DELETE } = handler;
 * ```
 */
export function createSiwxApiHandler(options: SiwxApiHandlerOptions) {
  if (!options?.sessionStore || !options?.nonceStore) {
    throw new Error('[SIWX-SERVER] createSiwxApiHandler requires both `sessionStore` and `nonceStore`.');
  }
  assertExpectedDomain('createSiwxApiHandler', options.policy);
  assertTrustedOrigins(options.trustedOrigins);

  const cookieName = options.cookieOptions?.name || 'siwx-session-v2';
  const ttlSeconds = options.ttlSeconds ?? (options.cookieOptions?.maxAge || 60 * 60 * 24 * 7);
  const maxPayloadBytes = 65536; // 64 KB default request boundary limit
  const jwt = options.jwt;
  if (jwt) assertSiwxJwtSettings(jwt.issuer, jwt.ttlSeconds ?? 600);

  const universalHandler = async (req: Request) => {
    try {
      const url = new URL(req.url);
      const pathParts = url.pathname.split('/').filter(Boolean);
      const action = pathParts[pathParts.length - 1] || '';

      // A page of another site can make a browser send a form here, and the browser keeps the cookie of the answer: the
      // visitor would be signed in as somebody else, or signed out. Reading the session or asking for a nonce sets none
      if (req.method !== 'GET' && action !== 'nonce' && isCrossSiteRequest(req, options)) {
        return new Response(JSON.stringify({ error: 'Request from another site' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      // 1. GET /session -> Return current session from store
      if (req.method === 'GET' && action === 'session') {
        const sessionId = parseCookie(req.headers.get('cookie'), cookieName);
        if (!sessionId) {
          return new Response(JSON.stringify(null), {
            status: 200,
            headers: NO_STORE_JSON_HEADERS,
          });
        }

        const record = await options.sessionStore.get(sessionId);
        // Re-check expirationTime and active policy on read so expired or newly disallowed sessions are rejected immediately.
        const session = isStoredSessionValid(record, options.policy) ? record.session : null;
        return new Response(JSON.stringify(session), {
          status: 200,
          headers: NO_STORE_JSON_HEADERS,
        });
      }

      // 2. GET/POST /nonce -> Issue a new challenge nonce with atomic store registration
      if ((req.method === 'GET' || req.method === 'POST') && action === 'nonce') {
        const nonce = generateNonce();
        await options.nonceStore.issue({ nonce, ttlSeconds: NONCE_TTL_SECONDS });
        return new Response(JSON.stringify({ nonce }), {
          status: 200,
          headers: NO_STORE_JSON_HEADERS,
        });
      }

      // 3. POST /verify -> Validate payload, atomically consume nonce, issue durable session
      if (req.method === 'POST' && action === 'verify') {
        const rawBody = await readBody(req, maxPayloadBytes);
        if (rawBody === null) {
          return new Response(JSON.stringify({ error: 'Payload Too Large' }), {
            status: 413,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        let rawParsed: Record<string, unknown>;
        try {
          rawParsed = JSON.parse(rawBody);
        } catch {
          return new Response(JSON.stringify({ error: 'Invalid JSON payload' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        if (!rawParsed || typeof rawParsed.message !== 'string' || typeof rawParsed.signature !== 'string') {
          return new Response(JSON.stringify({ error: 'Missing message or signature' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        const payload = {
          message: rawParsed.message,
          signature: rawParsed.signature,
        };

        let parsed: ParsedSiwxMessage | undefined;
        try {
          parsed = parseMessage(payload.message);
        } catch {
          // Unparseable messages are rejected inside verifySiwxPayload before any signature or RPC work.
        }

        let consumedNonce: string | undefined;
        if (parsed) {
          const validation = validateMessage(parsed, {
            skipExpiration: options.verifyOptions?.skipExpiration,
            policy: options.policy,
          });
          if (!validation.valid) {
            return new Response(JSON.stringify({ error: `Validation failed: ${validation.errors.join(', ')}` }), {
              status: 401,
              headers: { 'Content-Type': 'application/json' },
            });
          }

          // Consume the nonce before signature verification so unissued or replayed nonces cannot trigger
          // on-chain EIP-1271 / ERC-6492 eth_call requests via verifyOptions.publicClient.
          const nonceConsumed = await options.nonceStore.consume({ nonce: parsed.nonce });
          if (!nonceConsumed) {
            return new Response(JSON.stringify({ error: 'Nonce replay detected or nonce expired' }), {
              status: 401,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          consumedNonce = parsed.nonce;
        }

        const result = await verifySiwxPayload(payload, {
          ...options.verifyOptions,
          policy: options.policy,
        });

        if (!result.success || !result.data) {
          return new Response(JSON.stringify({ error: result.error || 'Verification failed' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        // Consume nonce if it was not already consumed above (e.g. mocked verifySiwxPayload).
        if (consumedNonce !== result.data.nonce) {
          const nonceConsumed = await options.nonceStore.consume({ nonce: result.data.nonce });
          if (!nonceConsumed) {
            return new Response(JSON.stringify({ error: 'Nonce replay detected or nonce expired' }), {
              status: 401,
              headers: { 'Content-Type': 'application/json' },
            });
          }
        }

        const session = toSession(result.data, result.method);
        let effectiveTtlSeconds = ttlSeconds;
        if (session.expirationTime !== undefined) {
          const remainingMs = Date.parse(session.expirationTime) - Date.now();
          if (!Number.isFinite(remainingMs) || remainingMs <= 0) {
            return new Response(JSON.stringify({ error: 'Session expired' }), {
              status: 401,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          // Cap store TTL and cookie Max-Age to the signed message's expirationTime so the session cannot outlive it.
          effectiveTtlSeconds = Math.min(ttlSeconds, Math.ceil(remainingMs / 1000));
        }

        const previousSessionId = parseCookie(req.headers.get('cookie'), cookieName);
        const record = await options.sessionStore.create({ session, ttlSeconds: effectiveTtlSeconds });
        // Revoke any prior session carried on the re-authenticating request so superseded session cookies cannot be reused.
        if (previousSessionId && previousSessionId !== record.id) {
          await options.sessionStore.revoke(previousSessionId);
        }

        const cookieHeader = createSessionCookie(record.id, {
          ...options.cookieOptions,
          name: cookieName,
          maxAge: effectiveTtlSeconds,
        });

        return new Response(JSON.stringify(session), {
          status: 200,
          headers: {
            ...NO_STORE_JSON_HEADERS,
            'Set-Cookie': cookieHeader,
          },
        });
      }

      // 5. GET /token -> Sign a short-lived JWT for the session of the cookie
      if (jwt && req.method === 'GET' && action === 'token') {
        const sessionId = parseCookie(req.headers.get('cookie'), cookieName);
        const record = sessionId ? await options.sessionStore.get(sessionId) : null;
        if (!isStoredSessionValid(record, options.policy)) {
          return new Response(JSON.stringify({ error: 'Not signed in' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
          });
        }

        try {
          const signed = await signSiwxJwt({
            session: record.session,
            key: await jwt.signingKey,
            issuer: jwt.issuer,
            audience: jwt.audience,
            ttlSeconds: jwt.ttlSeconds,
            subject: jwt.subject ? await jwt.subject(record) : siwxJwtSubject(record.session, record.subjectId),
            claims: jwt.claims ? await jwt.claims(record) : undefined,
            notAfter: record.expiresAt,
          });
          return new Response(JSON.stringify(signed), {
            status: 200,
            headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
          });
        } catch (error) {
          if (!(error instanceof RangeError)) throw error;
          return new Response(JSON.stringify({ error: 'Session expired' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
          });
        }
      }

      // 6. GET /jwks -> Public keys that verify the tokens
      if (jwt && req.method === 'GET' && action === 'jwks') {
        const jwks = createSiwxJwks([await jwt.signingKey, ...(jwt.previousKeys ?? [])]);
        return new Response(JSON.stringify(jwks), {
          status: 200,
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' },
        });
      }

      // 4. DELETE /session (or POST /logout) -> Revoke session in store and clear cookie
      if ((req.method === 'DELETE' && action === 'session') || (req.method === 'POST' && action === 'logout')) {
        const sessionId = parseCookie(req.headers.get('cookie'), cookieName);
        if (sessionId) {
          await options.sessionStore.revoke(sessionId);
        }

        return new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: {
            ...NO_STORE_JSON_HEADERS,
            'Set-Cookie': createClearCookie({ ...options.cookieOptions, name: cookieName }),
          },
        });
      }

      return new Response(JSON.stringify({ error: 'Not Found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (error) {
      console.error('[SIWX-SERVER] Durable Handler error:', error);
      return new Response(JSON.stringify({ error: 'Internal Server Error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  };

  return {
    GET: universalHandler,
    POST: universalHandler,
    DELETE: universalHandler,
  };
}

/**
 * Creates the SIWX route handlers of the stateless demo profile for a Next.js App Router catch-all route. The
 * session is an HMAC-signed token in an `HttpOnly` cookie (see {@link signStatelessDemoSession}), so no database or
 * Redis is needed. Intended for demos and prototypes only.
 *
 * - `GET|POST …/nonce`: returns `{ nonce }`, a nonce signed with the secret and valid for 300 seconds (see
 *   {@link issueStatelessDemoNonce}). Nothing is stored.
 * - `POST …/verify`: accepts a JSON `{ message, signature }` (size limit from `demoLimits`), runs
 *   `verifySiwxPayload` with the policy, accepts the message nonce only if it was issued by `/nonce`, has not
 *   expired and has not been used before on this server instance, sets the signed token as the session cookie and
 *   returns the `SiwxSession` JSON. Responds 400, 401 or 413 like the durable handler.
 * - `GET …/session`: verifies the cookie token and returns the session, or `null`.
 * - `DELETE …/session` or `POST …/logout`: clears the cookie.
 *
 * Refuses the pages of other sites with 403 like the durable handler (see `trustedOrigins`).
 *
 * Security limits: used nonces are remembered in the memory of each server instance only, so with several instances
 * a signed message can be replayed on another instance within the 300-second nonce lifetime; tokens cannot be
 * revoked before they expire. Keep `requireExpirationTime` and a short `maxSessionLifetimeSeconds`.
 *
 * Side effects: keeps the used nonces of this handler in memory until they expire.
 *
 * @param options - Signing secret, policy, cookie, limits and verification options.
 * @returns Route handlers to export as `GET`, `POST` and `DELETE`.
 * @throws {Error} If `signingSecret` is missing or shorter than 32 characters, or `policy.expectedDomain` is missing.
 * @throws {TypeError} If an entry of `trustedOrigins` is no origin.
 *
 * @example
 * ```ts
 * // app/api/siwx/[...siwx]/route.ts
 * import { createStatelessDemoSiwxHandler } from '@tuwaio/siwx-server/next';
 *
 * const handler = createStatelessDemoSiwxHandler({
 *   signingSecret: process.env.SIWX_DEMO_SIGNING_SECRET!,
 *   policy: {
 *     expectedDomain: 'tuwa.io',
 *     requireExpirationTime: true,
 *   },
 * });
 *
 * export const { GET, POST, DELETE } = handler;
 * ```
 */
export function createStatelessDemoSiwxHandler(options: StatelessDemoSiwxHandlerOptions) {
  if (!options?.signingSecret || options.signingSecret.length < 32) {
    throw new Error(
      '[SIWX-SERVER] createStatelessDemoSiwxHandler requires a `signingSecret` of at least 32 characters.',
    );
  }
  assertExpectedDomain('createStatelessDemoSiwxHandler', options.policy);
  assertTrustedOrigins(options.trustedOrigins);

  const cookieName = options.cookieOptions?.name || 'siwx-session-v2';
  const ttlSeconds = options.ttlSeconds ?? (options.cookieOptions?.maxAge || 1800); // 30 minutes default
  const maxPayloadBytes = options.demoLimits?.maxBodyBytes ?? 65536; // 64 KB default request boundary limit
  // Fall back to the finite default cap if maxUsedNonces is non-finite so NaN/Infinity cannot disable memory bounds.
  const rawMaxUsedNonces = options.demoLimits?.maxUsedNonces;
  const maxUsedNonces =
    typeof rawMaxUsedNonces === 'number' && Number.isFinite(rawMaxUsedNonces)
      ? Math.max(1, Math.floor(rawMaxUsedNonces))
      : DEFAULT_MAX_DEMO_USED_NONCES;

  // Nonces accepted by this handler instance, kept until they expire. Stateless nonces are otherwise reusable.
  // Bounded to maxUsedNonces and fail-closed when full so an attacker cannot force replay via eviction or exhaust memory.
  const usedNonces = new Map<string, number>();
  const consumeNonce = (nonce: string): boolean => {
    const now = Date.now();
    for (const [usedNonce, expiresAt] of usedNonces) {
      if (expiresAt < now) usedNonces.delete(usedNonce);
    }
    if (usedNonces.has(nonce)) return false;
    if (usedNonces.size >= maxUsedNonces) return false;
    usedNonces.set(nonce, now + NONCE_TTL_SECONDS * 1000);
    return true;
  };

  const universalHandler = async (req: Request) => {
    try {
      const url = new URL(req.url);
      const pathParts = url.pathname.split('/').filter(Boolean);
      const action = pathParts[pathParts.length - 1] || '';

      // A page of another site can make a browser send a form here, and the browser keeps the cookie of the answer: the
      // visitor would be signed in as somebody else, or signed out. Reading the session or asking for a nonce sets none
      if (req.method !== 'GET' && action !== 'nonce' && isCrossSiteRequest(req, options)) {
        return new Response(JSON.stringify({ error: 'Request from another site' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      // 1. GET /session -> Verify signed cookie and return session
      if (req.method === 'GET' && action === 'session') {
        const token = parseCookie(req.headers.get('cookie'), cookieName);
        if (!token) {
          return new Response(JSON.stringify(null), {
            status: 200,
            headers: NO_STORE_JSON_HEADERS,
          });
        }

        const session = await verifyStatelessDemoSession(token, options.signingSecret, options.policy);
        return new Response(JSON.stringify(session), {
          status: 200,
          headers: NO_STORE_JSON_HEADERS,
        });
      }

      // 2. GET/POST /nonce -> Issue a signed, short-lived nonce (no storage needed)
      if ((req.method === 'GET' || req.method === 'POST') && action === 'nonce') {
        const nonce = await issueStatelessDemoNonce(options.signingSecret, NONCE_TTL_SECONDS);
        return new Response(JSON.stringify({ nonce }), {
          status: 200,
          headers: NO_STORE_JSON_HEADERS,
        });
      }

      // 3. POST /verify -> Validate payload and issue signed demo token
      if (req.method === 'POST' && action === 'verify') {
        const rawBody = await readBody(req, maxPayloadBytes);
        if (rawBody === null) {
          return new Response(JSON.stringify({ error: 'Payload Too Large' }), {
            status: 413,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        let rawParsed: Record<string, unknown>;
        try {
          rawParsed = JSON.parse(rawBody);
        } catch {
          return new Response(JSON.stringify({ error: 'Invalid JSON payload' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        if (!rawParsed || typeof rawParsed.message !== 'string' || typeof rawParsed.signature !== 'string') {
          return new Response(JSON.stringify({ error: 'Missing message or signature' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        const payload = {
          message: rawParsed.message,
          signature: rawParsed.signature,
        };

        let parsed: ParsedSiwxMessage | undefined;
        try {
          parsed = parseMessage(payload.message);
        } catch {
          // Unparseable messages are rejected inside verifySiwxPayload before any signature or RPC work.
        }

        let consumedNonce: string | undefined;
        if (parsed) {
          const validation = validateMessage(parsed, {
            skipExpiration: options.verifyOptions?.skipExpiration,
            policy: options.policy,
          });
          if (!validation.valid) {
            return new Response(JSON.stringify({ error: `Validation failed: ${validation.errors.join(', ')}` }), {
              status: 401,
              headers: { 'Content-Type': 'application/json' },
            });
          }

          // Validate and consume the stateless nonce before signature verification so unissued or replayed
          // nonces cannot trigger on-chain EIP-1271 / ERC-6492 eth_call requests.
          const isNonceValid = await verifyStatelessDemoNonce(parsed.nonce, options.signingSecret);
          if (!isNonceValid || !consumeNonce(parsed.nonce)) {
            return new Response(JSON.stringify({ error: 'Nonce replay detected or nonce expired' }), {
              status: 401,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          consumedNonce = parsed.nonce;
        }

        const result = await verifySiwxPayload(payload, {
          ...options.verifyOptions,
          policy: options.policy,
        });

        if (!result.success || !result.data) {
          return new Response(JSON.stringify({ error: result.error || 'Verification failed' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        // Accept only nonces issued by /nonce that have not expired, once per handler instance.
        if (consumedNonce !== result.data.nonce) {
          const isNonceValid = await verifyStatelessDemoNonce(result.data.nonce, options.signingSecret);
          if (!isNonceValid || !consumeNonce(result.data.nonce)) {
            return new Response(JSON.stringify({ error: 'Nonce replay detected or nonce expired' }), {
              status: 401,
              headers: { 'Content-Type': 'application/json' },
            });
          }
        }

        const session = toSession(result.data);
        let effectiveTtlSeconds = ttlSeconds;
        if (session.expirationTime !== undefined) {
          const remainingMs = Date.parse(session.expirationTime) - Date.now();
          if (!Number.isFinite(remainingMs) || remainingMs <= 0) {
            return new Response(JSON.stringify({ error: 'Session expired' }), {
              status: 401,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          // Cap token and cookie lifetime to the earlier of session.expirationTime and ttlSeconds.
          effectiveTtlSeconds = Math.min(ttlSeconds, Math.ceil(remainingMs / 1000));
        }

        const signedToken = await signStatelessDemoSession(session, options.signingSecret, effectiveTtlSeconds);

        const cookieHeader = createSessionCookie(signedToken, {
          ...options.cookieOptions,
          name: cookieName,
          maxAge: effectiveTtlSeconds,
        });

        return new Response(JSON.stringify(session), {
          status: 200,
          headers: {
            ...NO_STORE_JSON_HEADERS,
            'Set-Cookie': cookieHeader,
          },
        });
      }

      // 4. DELETE /session (or POST /logout) -> Clear cookie
      if ((req.method === 'DELETE' && action === 'session') || (req.method === 'POST' && action === 'logout')) {
        return new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: {
            ...NO_STORE_JSON_HEADERS,
            'Set-Cookie': createClearCookie({ ...options.cookieOptions, name: cookieName }),
          },
        });
      }

      return new Response(JSON.stringify({ error: 'Not Found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (error) {
      console.error('[SIWX-SERVER] Stateless Demo Handler error:', error);
      return new Response(JSON.stringify({ error: 'Internal Server Error' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  };

  return {
    GET: universalHandler,
    POST: universalHandler,
    DELETE: universalHandler,
  };
}

export { getSiwxServerSession } from './server';
export type { GetSiwxServerSessionOptions, SiwxJwtOptions } from './types';
