/**
 * @file Tells the requests of the app's own pages from those that a page of another site makes a browser send.
 */

import type { CrossSiteRequestOptions } from './types';

/** The scheme and the host of a URL or an origin; `undefined` for a text that names none (`null`, a bare host). */
function siteOf(value: string): { protocol: string; host: string } | undefined {
  try {
    const { protocol, host } = new URL(value);
    return host ? { protocol, host } : undefined;
  } catch {
    return undefined;
  }
}

/** One value, a list or nothing, as a list. */
const listOf = (value: string | string[] | undefined): string[] => (value === undefined ? [] : [value].flat());

/**
 * Tells whether a page of another site made the browser send this request. Ask it in your own route handlers before a
 * request opens or ends a session: a browser sends a form of any site to yours and keeps the cookie of the answer,
 * `SameSite=Strict` included, so without this check another site can sign your visitor in as a wallet of its owner.
 * `createSiwxApiHandler` and `createStatelessDemoSiwxHandler` ask it themselves.
 *
 * It reads the headers a browser sets and no page can change: a request is of your app when `Sec-Fetch-Site` is
 * `same-origin`, or when `Origin` names the host of the request (its URL, `Host` or `X-Forwarded-Host`), an
 * `expectedDomain`, the origin of an `expectedUri` or one of `trustedOrigins`. A request with neither header comes from
 * a server, a script or a native app, not from a page, and is not of another site.
 *
 * @param request - The incoming request; its URL and headers are read, its body is not.
 * @param options - The pages of your app beyond the host of the request.
 * @returns `true` when the request came from a page of another site and has to be refused.
 *
 * @example
 * ```ts
 * const policy = { expectedDomain: 'app.tuwa.io' };
 *
 * if (isCrossSiteRequest(request, { policy })) {
 *   return Response.json({ error: 'Request from another site' }, { status: 403 });
 * }
 * ```
 */
export function isCrossSiteRequest(
  request: Pick<Request, 'url' | 'headers'>,
  options: CrossSiteRequestOptions = {},
): boolean {
  // The browser compares the page with the address it opened, so a proxy in between does not change this answer
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite === 'same-origin') return false;
  const otherOrigin = fetchSite !== null && fetchSite !== 'none';

  // Browsers name the page in every request that changes something, or write "null" where the page hides it
  const origin = request.headers.get('origin');
  if (origin === null) return otherOrigin;
  const page = siteOf(origin);
  if (!page) return true;

  const isPageHost = (host: string | null) => siteOf(`${page.protocol}//${host?.trim()}`)?.host === page.host;
  if (listOf(options.policy?.expectedDomain).some(isPageHost)) return false;
  const ownOrigins = [...listOf(options.policy?.expectedUri), ...(options.trustedOrigins ?? [])].map(siteOf);
  if (ownOrigins.some((own) => own?.protocol === page.protocol && own.host === page.host)) return false;
  if (otherOrigin) return true;

  // A browser too old for Sec-Fetch-Site. Behind a proxy the URL may name the server itself (Next.js gives
  // http://localhost:3000), and the site is in Host or in X-Forwarded-Host. The scheme is not compared: a proxy that
  // ends TLS passes the request on over http
  const { host } = new URL(request.url);
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0] ?? null;
  return ![host, request.headers.get('host'), forwardedHost].some(isPageHost);
}

/**
 * Refuses an entry of `trustedOrigins` that is no origin: it would match no page, and nobody would be told why.
 *
 * @param trustedOrigins - The option as the app gave it.
 * @throws {TypeError} If an entry has no scheme or no host.
 * @internal
 */
export function assertTrustedOrigins(trustedOrigins: string[] = []): void {
  for (const entry of trustedOrigins) {
    if (siteOf(entry)) continue;
    throw new TypeError(
      `[SIWX-SERVER] trustedOrigins takes origins such as "https://admin.example.org". Got: ${JSON.stringify(entry)}`,
    );
  }
}
