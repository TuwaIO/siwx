import { buildMessage } from '@tuwaio/siwx-core';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { describe, expect, it } from 'vitest';

import { isCrossSiteRequest } from './crossSite';
import { createSiwxApiHandler, createStatelessDemoSiwxHandler } from './next';
import { MemorySiwxNonceStore, MemorySiwxSessionStore } from './server';

const SITE = 'https://app.example.com';
const COOKIE = 'siwx-session-v2';

const wallet = privateKeyToAccount(generatePrivateKey());

type Options = Pick<Parameters<typeof createSiwxApiHandler>[0], 'policy' | 'trustedOrigins'>;

/** Both handlers answer the same routes, so both have to tell the pages of the app from the pages of others. */
const profiles = [
  [
    'createSiwxApiHandler',
    (options: Options) =>
      createSiwxApiHandler({
        sessionStore: new MemorySiwxSessionStore(),
        nonceStore: new MemorySiwxNonceStore(),
        ...options,
      }),
  ],
  [
    'createStatelessDemoSiwxHandler',
    (options: Options) =>
      createStatelessDemoSiwxHandler({ signingSecret: '0123456789abcdef0123456789abcdef', ...options }),
  ],
] as const;

/** What a browser says of the page that sent a request. */
type Sender = Record<string, string>;

const OTHER_SITES: [string, Sender][] = [
  [
    'a form on another site',
    {
      origin: 'https://evil.example',
      'sec-fetch-site': 'cross-site',
      'sec-fetch-mode': 'navigate',
      'content-type': 'text/plain',
    },
  ],
  ['a page of a neighbouring subdomain', { origin: 'https://blog.example.com', 'sec-fetch-site': 'same-site' }],
  ['another site in a browser without Sec-Fetch-Site', { origin: 'https://evil.example' }],
  ['a page that hides its origin', { origin: 'null', 'sec-fetch-site': 'cross-site' }],
  ['a page that hides its origin in a browser without Sec-Fetch-Site', { origin: 'null' }],
  ['another site in a request without Origin', { 'sec-fetch-site': 'cross-site' }],
  ['a reload of what another site sent', { origin: 'https://evil.example', 'sec-fetch-site': 'none' }],
  ['a site whose name only starts like the app', { origin: 'https://app.example.com.evil.example' }],
  ['a site whose name only ends like the app', { origin: 'https://evil-app.example.com' }],
];

describe.each(profiles)('requests of other sites: %s', (_name, createHandler) => {
  const policy = { expectedDomain: 'app.example.com' };

  /** A sign-in that is right in everything but, perhaps, where it is sent from. */
  const signIn = async (handler: ReturnType<typeof createHandler>, { url = SITE, domain = 'app.example.com' } = {}) => {
    const issued = await handler.POST(new Request(`${url}/api/siwx/nonce`, { method: 'POST' }));
    const { nonce } = (await issued.json()) as { nonce: string };
    const message = buildMessage({
      domain,
      address: `eip155:1:${wallet.address}`,
      uri: `https://${domain}`,
      version: '1',
      chainId: 'eip155:1',
      nonce,
      issuedAt: new Date().toISOString(),
      expirationTime: new Date(Date.now() + 600_000).toISOString(),
    });
    const body = JSON.stringify({ message, signature: await wallet.signMessage({ message }) });
    return (headers: Sender = {}) =>
      handler.POST(new Request(`${url}/api/siwx/verify`, { method: 'POST', headers, body }));
  };

  /** The cookie of a session opened from the page of the app. */
  const sessionCookie = async (handler: ReturnType<typeof createHandler>) => {
    const verify = await signIn(handler);
    const cookie = (await verify({ origin: SITE, 'sec-fetch-site': 'same-origin' })).headers.get('set-cookie') ?? '';
    return cookie.split(';')[0];
  };

  const sessionOf = async (handler: ReturnType<typeof createHandler>, cookie: string) =>
    (await handler.GET(new Request(`${SITE}/api/siwx/session`, { headers: { cookie } }))).json();

  it.each(OTHER_SITES)('opens no session for %s', async (_who, headers) => {
    const verify = await signIn(createHandler({ policy }));

    const refused = await verify(headers);
    expect(refused.status).toBe(403);
    expect(refused.headers.get('set-cookie')).toBeNull();

    // The refusal comes before anything is done: the person who signs in on the app still can, with the same nonce
    expect((await verify({ origin: SITE, 'sec-fetch-site': 'same-origin' })).status).toBe(200);
  });

  it.each(OTHER_SITES)('ends no session for %s', async (_who, headers) => {
    const handler = createHandler({ policy });
    const cookie = await sessionCookie(handler);

    for (const [method, action] of [
      ['POST', 'logout'],
      ['DELETE', 'session'],
    ] as const) {
      const request = new Request(`${SITE}/api/siwx/${action}`, { method, headers: { ...headers, cookie } });
      const refused = await handler[method](request);
      expect(refused.status).toBe(403);
      expect(refused.headers.get('set-cookie')).toBeNull();
    }
    expect(await sessionOf(handler, cookie)).toMatchObject({ domain: 'app.example.com' });
  });

  const OWN_PAGES: [string, Sender][] = [
    ['the page of the app', { origin: SITE, 'sec-fetch-site': 'same-origin' }],
    ['a page of the app that sends no referrer', { origin: 'null', 'sec-fetch-site': 'same-origin' }],
    ['the page of the app in a browser without Sec-Fetch-Site', { origin: SITE }],
    ['a server, a script or a native app', {}],
  ];

  it.each(OWN_PAGES)('signs in and out for %s', async (_who, headers) => {
    const handler = createHandler({ policy });

    const signedIn = await (await signIn(handler))(headers);
    expect(signedIn.status).toBe(200);
    expect(signedIn.headers.get('set-cookie')).toContain(`${COOKIE}=`);

    const signedOut = await handler.POST(new Request(`${SITE}/api/siwx/logout`, { method: 'POST', headers }));
    expect(signedOut.status).toBe(200);
    expect(signedOut.headers.get('set-cookie')).toContain('Max-Age=0');
  });

  it('takes the page of the app when the routes are served from another host', async () => {
    const byDomain = await signIn(createHandler({ policy }), { url: 'https://api.example.net' });
    expect((await byDomain({ origin: SITE, 'sec-fetch-site': 'cross-site' })).status).toBe(200);
  });

  it('takes the pages named in trustedOrigins, by their whole origin', async () => {
    const handler = createHandler({ policy, trustedOrigins: ['https://admin.example.org/'] });
    const from = (origin: string) => ({ origin, 'sec-fetch-site': 'cross-site' });

    const verify = await signIn(handler);
    expect((await verify(from('http://admin.example.org'))).status).toBe(403);
    expect((await verify(from('https://admin.example.org:8443'))).status).toBe(403);
    expect((await verify(from('https://admin.example.org'))).status).toBe(200);
  });

  it.each(['admin.example.org', 'localhost:3000', ''])('refuses "%s" in trustedOrigins at once', (entry) => {
    expect(() => createHandler({ policy, trustedOrigins: [entry] })).toThrow('trustedOrigins');
  });

  it('answers what changes nothing to everybody: the nonce, the session', async () => {
    const handler = createHandler({ policy });
    const headers = { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' };

    for (const [method, action] of [
      ['GET', 'nonce'],
      ['POST', 'nonce'],
      ['GET', 'session'],
    ] as const) {
      const response = await handler[method](new Request(`${SITE}/api/siwx/${action}`, { method, headers }));
      expect(response.status).toBe(200);
      expect(response.headers.get('set-cookie')).toBeNull();
    }
  });
});

// For routes of your own, which may have no policy
describe('isCrossSiteRequest() without the domain of the app', () => {
  const isForeign = (url: string, headers: Sender, options?: Parameters<typeof isCrossSiteRequest>[1]) =>
    isCrossSiteRequest(new Request(`${url}/api/siwx/verify`, { method: 'POST', headers }), options);

  // Behind a proxy the URL of a request names the server itself (http://localhost:3000 in Next.js), and the site is in
  // the Host header or, where the proxy writes its own there, in X-Forwarded-Host
  it.each([
    ['the URL', SITE, {}],
    ['Host', 'http://localhost:3000', { host: 'app.example.com' }],
    [
      'X-Forwarded-Host',
      'http://localhost:3000',
      { host: 'web:3000', 'x-forwarded-host': 'App.example.com:443, web:3000' },
    ],
  ])('knows the app by %s', (_where, url, forwarded) => {
    expect(isForeign(url, { ...forwarded, origin: 'https://evil.example' })).toBe(true);
    // The browser compared the page with the address it opened: another scheme is another site
    const overHttp = { origin: 'http://app.example.com', 'sec-fetch-site': 'cross-site' };
    expect(isForeign(url, { ...forwarded, ...overHttp })).toBe(true);
    expect(isForeign(url, { ...forwarded, origin: SITE })).toBe(false);
    expect(isForeign(url, { ...forwarded, origin: SITE, 'sec-fetch-site': 'none' })).toBe(false);
  });

  it('knows the app by the origin of its URI, when the routes are served from another host', () => {
    const options = { policy: { expectedUri: `${SITE}/welcome` } };
    const from = (origin: string) => ({ origin, 'sec-fetch-site': 'cross-site' });

    expect(isForeign('https://api.example.net', from('https://evil.example'), options)).toBe(true);
    expect(isForeign('https://api.example.net', from(SITE), options)).toBe(false);
  });
});
