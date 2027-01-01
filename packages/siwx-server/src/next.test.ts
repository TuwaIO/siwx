import { buildMessage } from '@tuwaio/siwx-core';
import { describe, expect, it, vi } from 'vitest';

import { verifySiwxJwt } from './jwt';
import { generateSiwxJwtKey, importSiwxJwtKey } from './jwtKeys';
import { createSiwxApiHandler, createStatelessDemoSiwxHandler } from './next';
import * as serverModule from './server';
import { MemorySiwxNonceStore, MemorySiwxSessionStore } from './server';

const TEST_SECRET = '0123456789abcdef0123456789abcdef'; // 32 characters

describe('createSiwxApiHandler (Durable Profile)', () => {
  it('throws error if sessionStore or nonceStore is missing', () => {
    // @ts-expect-error test missing params
    expect(() => createSiwxApiHandler({})).toThrow('requires both `sessionStore` and `nonceStore`');
  });

  const sessionStore = new MemorySiwxSessionStore();
  const nonceStore = new MemorySiwxNonceStore();

  const handler = createSiwxApiHandler({
    sessionStore,
    nonceStore,
    policy: { expectedDomain: 'tuwa.io' },
    cookieOptions: { name: 'siwx-test-session' },
  });

  const { GET, POST, DELETE } = handler;

  describe('GET /session', () => {
    it('returns null if no session cookie exists', async () => {
      const req = new Request('http://localhost/api/siwx/session', { method: 'GET' });
      const response = await GET(req);
      expect(response.status).toBe(200);
      expect(response.headers.get('Cache-Control')).toBe('no-store');
      const data = await response.json();
      expect(data).toBeNull();
    });

    it('returns stored session if valid session cookie exists', async () => {
      const record = await sessionStore.create({
        session: {
          address: 'eip155:1:0x123',
          chainId: 'eip155:1',
          domain: 'tuwa.io',
          nonce: '12345678',
          issuedAt: new Date().toISOString(),
        },
        ttlSeconds: 300,
      });

      const req = new Request('http://localhost/api/siwx/session', {
        method: 'GET',
        headers: { Cookie: `siwx-test-session=${record.id}` },
      });
      const response = await GET(req);
      expect(response.status).toBe(200);
      expect(response.headers.get('Cache-Control')).toBe('no-store');
      const data = await response.json();
      expect(data?.address).toBe('eip155:1:0x123');
    });

    it('returns null when stored session expirationTime has passed', async () => {
      const record = await sessionStore.create({
        session: {
          address: 'eip155:1:0x123',
          chainId: 'eip155:1',
          domain: 'tuwa.io',
          nonce: '12345678',
          issuedAt: new Date(Date.now() - 7200_000).toISOString(),
          expirationTime: new Date(Date.now() - 3600_000).toISOString(),
        },
        ttlSeconds: 604_800,
      });

      const req = new Request('http://localhost/api/siwx/session', {
        method: 'GET',
        headers: { Cookie: `siwx-test-session=${record.id}` },
      });
      const response = await GET(req);
      expect(response.status).toBe(200);
      expect(await response.json()).toBeNull();
    });

    it('enforces options.policy on GET /session for stored sessions', async () => {
      const policySessionStore = new MemorySiwxSessionStore();
      const policyHandler = createSiwxApiHandler({
        sessionStore: policySessionStore,
        nonceStore: new MemorySiwxNonceStore(),
        cookieOptions: { name: 'siwx-policy-session' },
        policy: {
          expectedDomain: 'app.example.com',
          allowedChainIds: ['eip155:8453'],
        },
      });

      const wrongDomain = await policySessionStore.create({
        session: {
          address: 'eip155:8453:0x123',
          chainId: 'eip155:8453',
          domain: 'other.example.com',
          nonce: '12345678',
          issuedAt: new Date().toISOString(),
        },
        ttlSeconds: 3600,
      });
      const wrongChain = await policySessionStore.create({
        session: {
          address: 'eip155:1:0x123',
          chainId: 'eip155:1',
          domain: 'app.example.com',
          nonce: '12345678',
          issuedAt: new Date().toISOString(),
        },
        ttlSeconds: 3600,
      });

      for (const id of [wrongDomain.id, wrongChain.id]) {
        const res = await policyHandler.GET(
          new Request('http://localhost/api/siwx/session', {
            method: 'GET',
            headers: { Cookie: `siwx-policy-session=${id}` },
          }),
        );
        expect(res.status).toBe(200);
        expect(await res.json()).toBeNull();
      }
    });
  });

  describe('POST /nonce', () => {
    it('generates and registers a nonce in nonceStore with Cache-Control: no-store', async () => {
      const req = new Request('http://localhost/api/siwx/nonce', { method: 'POST' });
      const response = await POST(req);
      expect(response.status).toBe(200);
      expect(response.headers.get('Cache-Control')).toBe('no-store');
      const data = await response.json();
      expect(data.nonce).toHaveLength(32);

      // Verify that the issued nonce can be consumed once
      const consumed = await nonceStore.consume({ nonce: data.nonce });
      expect(consumed).toBe(true);
    });
  });

  describe('POST /verify', () => {
    it('returns 400 if message or signature is missing', async () => {
      const req = new Request('http://localhost/api/siwx/verify', {
        method: 'POST',
        body: JSON.stringify({ message: 'only-msg' }),
      });
      const response = await POST(req);
      expect(response.status).toBe(400);
    });

    it('returns 401 if payload verification fails', async () => {
      vi.spyOn(serverModule, 'verifySiwxPayload').mockResolvedValueOnce({
        success: false,
        error: 'Signature invalid',
      });

      const req = new Request('http://localhost/api/siwx/verify', {
        method: 'POST',
        body: JSON.stringify({ message: 'msg', signature: 'sig' }),
      });
      const response = await POST(req);
      expect(response.status).toBe(401);
    });

    it('returns 401 if nonce replay is detected (consume returns false)', async () => {
      const mockParsed = {
        nonce: 'replayed_nonce',
        address: 'eip155:1:0x123',
        chainId: 'eip155:1' as const,
        domain: 'tuwa.io',
        uri: 'https://tuwa.io',
        version: '1' as const,
        issuedAt: new Date().toISOString(),
      };

      vi.spyOn(serverModule, 'verifySiwxPayload').mockResolvedValueOnce({
        success: true,
        data: mockParsed,
      });

      const req = new Request('http://localhost/api/siwx/verify', {
        method: 'POST',
        body: JSON.stringify({ message: 'msg', signature: 'sig' }),
      });
      const response = await POST(req);
      expect(response.status).toBe(401);
      const data = await response.json();
      expect(data.error).toContain('Nonce replay');
    });

    it('returns 200, saves to store, and sets HttpOnly cookie on success', async () => {
      const validNonce = 'valid_nonce_12345';
      await nonceStore.issue({ nonce: validNonce, ttlSeconds: 60 });

      const mockParsed = {
        nonce: validNonce,
        address: 'eip155:1:0x123',
        chainId: 'eip155:1' as const,
        domain: 'tuwa.io',
        uri: 'https://tuwa.io',
        version: '1' as const,
        issuedAt: new Date().toISOString(),
      };

      vi.spyOn(serverModule, 'verifySiwxPayload').mockResolvedValueOnce({
        success: true,
        data: mockParsed,
      });

      const req = new Request('http://localhost/api/siwx/verify', {
        method: 'POST',
        body: JSON.stringify({ message: 'msg', signature: 'sig' }),
      });
      const response = await POST(req);
      expect(response.status).toBe(200);

      const cookieHeader = response.headers.get('Set-Cookie');
      expect(cookieHeader).toContain('siwx-test-session=');
      expect(cookieHeader).toContain('HttpOnly');
    });

    it('keeps in the session how the signature was verified', async () => {
      const validNonce = 'method_nonce_12345';
      await nonceStore.issue({ nonce: validNonce, ttlSeconds: 60 });
      vi.spyOn(serverModule, 'verifySiwxPayload').mockResolvedValueOnce({
        success: true,
        namespace: 'eip155',
        method: 'eip1271',
        data: {
          nonce: validNonce,
          address: 'eip155:8453:0x1111111111111111111111111111111111111111',
          chainId: 'eip155:8453' as const,
          domain: 'tuwa.io',
          uri: 'https://tuwa.io',
          version: '1' as const,
          issuedAt: new Date().toISOString(),
        },
      });

      const response = await POST(
        new Request('http://localhost/api/siwx/verify', {
          method: 'POST',
          body: JSON.stringify({ message: 'msg', signature: 'sig' }),
        }),
      );
      const sessionId = /siwx-test-session=([^;]+)/.exec(response.headers.get('Set-Cookie') ?? '')?.[1];

      expect((await response.json()).verificationMethod).toBe('eip1271');
      expect((await sessionStore.get(sessionId!))?.session.verificationMethod).toBe('eip1271');
    });

    it('caps stored session TTL and cookie Max-Age to session.expirationTime', async () => {
      const validNonce = 'cap_ttl_nonce_12345';
      await nonceStore.issue({ nonce: validNonce, ttlSeconds: 60 });
      const expiresInSeconds = 120;
      const expirationTime = new Date(Date.now() + expiresInSeconds * 1000).toISOString();

      vi.spyOn(serverModule, 'verifySiwxPayload').mockResolvedValueOnce({
        success: true,
        data: {
          nonce: validNonce,
          address: 'eip155:1:0x123',
          chainId: 'eip155:1' as const,
          domain: 'tuwa.io',
          uri: 'https://tuwa.io',
          version: '1' as const,
          issuedAt: new Date().toISOString(),
          expirationTime,
        },
      });

      const response = await POST(
        new Request('http://localhost/api/siwx/verify', {
          method: 'POST',
          body: JSON.stringify({ message: 'msg', signature: 'sig' }),
        }),
      );
      expect(response.status).toBe(200);

      const cookieHeader = response.headers.get('Set-Cookie') ?? '';
      const maxAge = Number(/Max-Age=(\d+)/.exec(cookieHeader)?.[1]);
      expect(maxAge).toBeGreaterThan(0);
      expect(maxAge).toBeLessThanOrEqual(expiresInSeconds);

      const sessionId = /siwx-test-session=([^;]+)/.exec(cookieHeader)?.[1];
      const record = await sessionStore.get(sessionId!);
      expect(record).not.toBeNull();
      expect(record!.expiresAt).toBeLessThanOrEqual(Date.parse(expirationTime) + 1000);
    });

    it('validates and consumes the nonce before invoking publicClient on POST /verify', async () => {
      const localSessionStore = new MemorySiwxSessionStore();
      const localNonceStore = new MemorySiwxNonceStore();
      const consumeSpy = vi.spyOn(localNonceStore, 'consume');
      const publicClientSpy = vi.fn();

      const localHandler = createSiwxApiHandler({
        sessionStore: localSessionStore,
        nonceStore: localNonceStore,
        policy: { expectedDomain: 'tuwa.io' },
        verifyOptions: { publicClient: publicClientSpy },
      });

      const message = buildMessage({
        domain: 'tuwa.io',
        address: 'eip155:1:0x1111111111111111111111111111111111111111',
        uri: 'https://tuwa.io',
        version: '1',
        chainId: 'eip155:1',
        nonce: 'unissuednonce99',
        issuedAt: new Date().toISOString(),
      });

      const response = await localHandler.POST(
        new Request('http://localhost/api/siwx/verify', {
          method: 'POST',
          body: JSON.stringify({ message, signature: '0x1234' }),
        }),
      );

      expect(response.status).toBe(401);
      expect(consumeSpy).toHaveBeenCalledWith({ nonce: 'unissuednonce99' });
      expect(publicClientSpy).not.toHaveBeenCalled();
    });

    it('revokes the previous cookie session on successful re-authentication only', async () => {
      const previousRecord = await sessionStore.create({
        session: {
          address: 'eip155:1:0xOldAccount',
          chainId: 'eip155:1',
          domain: 'tuwa.io',
          nonce: 'oldnonce1234',
          issuedAt: new Date().toISOString(),
        },
        ttlSeconds: 300,
      });

      // Failed verification must keep the previous session intact
      vi.spyOn(serverModule, 'verifySiwxPayload').mockResolvedValueOnce({
        success: false,
        error: 'Bad signature',
      });
      const failedRes = await POST(
        new Request('http://localhost/api/siwx/verify', {
          method: 'POST',
          headers: { Cookie: `siwx-test-session=${previousRecord.id}` },
          body: JSON.stringify({ message: 'msg', signature: 'sig' }),
        }),
      );
      expect(failedRes.status).toBe(401);
      expect(await sessionStore.get(previousRecord.id)).not.toBeNull();

      // Successful re-authentication revokes the previous session
      const nextNonce = 'reauth_nonce_12345';
      await nonceStore.issue({ nonce: nextNonce, ttlSeconds: 60 });
      vi.spyOn(serverModule, 'verifySiwxPayload').mockResolvedValueOnce({
        success: true,
        data: {
          nonce: nextNonce,
          address: 'eip155:1:0xNewAccount',
          chainId: 'eip155:1' as const,
          domain: 'tuwa.io',
          uri: 'https://tuwa.io',
          version: '1' as const,
          issuedAt: new Date().toISOString(),
        },
      });
      const okRes = await POST(
        new Request('http://localhost/api/siwx/verify', {
          method: 'POST',
          headers: { Cookie: `siwx-test-session=${previousRecord.id}` },
          body: JSON.stringify({ message: 'msg', signature: 'sig' }),
        }),
      );
      expect(okRes.status).toBe(200);
      expect(await sessionStore.get(previousRecord.id)).toBeNull();
    });

    it('enforces payload size limit in UTF-8 bytes rather than UTF-16 code units', async () => {
      // 25,000 3-byte UTF-8 characters = 25,000 UTF-16 code units (< 65,536) but 75,000 UTF-8 bytes (> 65,536)
      const multibyteBody = JSON.stringify({ message: '€'.repeat(25_000), signature: '0x1234' });
      expect(multibyteBody.length).toBeLessThan(65_536);

      const response = await POST(
        new Request('http://localhost/api/siwx/verify', {
          method: 'POST',
          body: multibyteBody,
        }),
      );
      expect(response.status).toBe(413);
    });
  });

  describe('DELETE /session', () => {
    it('revokes session in store and clears cookie', async () => {
      const record = await sessionStore.create({
        session: {
          address: 'eip155:1:0x123',
          chainId: 'eip155:1' as const,
          domain: 'tuwa.io',
          nonce: '12345678',
          issuedAt: new Date().toISOString(),
        },
        ttlSeconds: 300,
      });

      const req = new Request('http://localhost/api/siwx/session', {
        method: 'DELETE',
        headers: { Cookie: `siwx-test-session=${record.id}` },
      });
      const response = await DELETE(req);
      expect(response.status).toBe(200);
      expect(response.headers.get('Cache-Control')).toBe('no-store');

      const clearCookie = response.headers.get('Set-Cookie');
      expect(clearCookie).toContain('Max-Age=0');

      // Verify revoked
      const fetched = await sessionStore.get(record.id);
      expect(fetched).toBeNull();

      // POST /logout also sets Cache-Control: no-store
      const logoutRes = await POST(new Request('http://localhost/api/siwx/logout', { method: 'POST' }));
      expect(logoutRes.status).toBe(200);
      expect(logoutRes.headers.get('Cache-Control')).toBe('no-store');
    });
  });
});

describe('createStatelessDemoSiwxHandler (Stateless Demo Profile)', () => {
  it('throws error if signingSecret is too short', () => {
    expect(() =>
      createStatelessDemoSiwxHandler({ signingSecret: 'short', policy: { expectedDomain: 'tuwa.io' } }),
    ).toThrow('at least 32 characters');
  });

  const demoHandler = createStatelessDemoSiwxHandler({
    signingSecret: TEST_SECRET,
    policy: { expectedDomain: 'tuwa.io' },
    cookieOptions: { name: 'siwx-demo-session' },
  });

  const { GET, POST, DELETE } = demoHandler;

  it('handles full demo sign-in and session retrieval flow without DB/Redis', async () => {
    const nonceRes = await GET(new Request('http://localhost/api/siwx/nonce', { method: 'GET' }));
    expect(nonceRes.headers.get('Cache-Control')).toBe('no-store');
    const { nonce } = (await nonceRes.json()) as { nonce: string };

    const unauthSessionRes = await GET(new Request('http://localhost/api/siwx/session', { method: 'GET' }));
    expect(unauthSessionRes.headers.get('Cache-Control')).toBe('no-store');
    expect(await unauthSessionRes.json()).toBeNull();

    const mockParsed = {
      nonce,
      address: 'eip155:1:0xDemoAccount',
      chainId: 'eip155:1' as const,
      domain: 'tuwa.io',
      uri: 'https://tuwa.io',
      version: '1' as const,
      issuedAt: new Date().toISOString(),
      expirationTime: new Date(Date.now() + 1800 * 1000).toISOString(),
    };

    vi.spyOn(serverModule, 'verifySiwxPayload').mockResolvedValueOnce({
      success: true,
      data: mockParsed,
    });

    const verifyReq = new Request('http://localhost/api/siwx/verify', {
      method: 'POST',
      body: JSON.stringify({ message: 'msg', signature: 'sig' }),
    });
    const verifyRes = await POST(verifyReq);
    expect(verifyRes.status).toBe(200);

    const setCookie = verifyRes.headers.get('Set-Cookie');
    expect(setCookie).toContain('siwx-demo-session=');
    expect(setCookie).toContain('HttpOnly');

    const tokenMatch = setCookie?.match(/siwx-demo-session=([^;]+)/);
    const token = tokenMatch?.[1];
    expect(token).toBeTruthy();

    // Now call GET /session with that token
    const sessionReq = new Request('http://localhost/api/siwx/session', {
      method: 'GET',
      headers: { Cookie: `siwx-demo-session=${token}` },
    });
    const sessionRes = await GET(sessionReq);
    expect(sessionRes.status).toBe(200);
    expect(sessionRes.headers.get('Cache-Control')).toBe('no-store');
    const sessionData = await sessionRes.json();
    expect(sessionData?.address).toBe('eip155:1:0xDemoAccount');

    // Now call DELETE /session
    const logoutReq = new Request('http://localhost/api/siwx/session', { method: 'DELETE' });
    const logoutRes = await DELETE(logoutReq);
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get('Cache-Control')).toBe('no-store');
    expect(logoutRes.headers.get('Set-Cookie')).toContain('Max-Age=0');

    // POST /logout also sets Cache-Control: no-store
    const postLogoutRes = await POST(new Request('http://localhost/api/siwx/logout', { method: 'POST' }));
    expect(postLogoutRes.status).toBe(200);
    expect(postLogoutRes.headers.get('Cache-Control')).toBe('no-store');
  });

  it('issues signed nonces and rejects nonces it did not issue', async () => {
    const nonceRes = await GET(new Request('http://localhost/api/siwx/nonce', { method: 'GET' }));
    const { nonce } = (await nonceRes.json()) as { nonce: string };
    expect(await serverModule.verifyStatelessDemoNonce(nonce, TEST_SECRET)).toBe(true);

    vi.spyOn(serverModule, 'verifySiwxPayload').mockResolvedValueOnce({
      success: true,
      data: {
        nonce: 'a4f3b2c1d0e5f6789abc0123456789ab', // generated by a client, not by /nonce
        address: 'eip155:1:0xDemoAccount',
        chainId: 'eip155:1',
        domain: 'tuwa.io',
        uri: 'https://tuwa.io',
        version: '1',
        issuedAt: new Date().toISOString(),
      },
    });

    const res = await POST(
      new Request('http://localhost/api/siwx/verify', {
        method: 'POST',
        body: JSON.stringify({ message: 'msg', signature: 'sig' }),
      }),
    );
    expect(res.status).toBe(401);
    expect(res.headers.get('Set-Cookie')).toBeNull();
  });

  it('accepts an issued nonce only once', async () => {
    const nonceRes = await GET(new Request('http://localhost/api/siwx/nonce', { method: 'GET' }));
    const { nonce } = (await nonceRes.json()) as { nonce: string };
    const parsed = {
      nonce,
      address: 'eip155:1:0xDemoAccount',
      chainId: 'eip155:1' as const,
      domain: 'tuwa.io',
      uri: 'https://tuwa.io',
      version: '1' as const,
      issuedAt: new Date().toISOString(),
    };
    const verify = () =>
      POST(
        new Request('http://localhost/api/siwx/verify', {
          method: 'POST',
          body: JSON.stringify({ message: 'msg', signature: 'sig' }),
        }),
      );

    vi.spyOn(serverModule, 'verifySiwxPayload').mockResolvedValueOnce({ success: true, data: parsed });
    expect((await verify()).status).toBe(200);

    vi.spyOn(serverModule, 'verifySiwxPayload').mockResolvedValueOnce({ success: true, data: parsed });
    const replay = await verify();
    expect(replay.status).toBe(401);
    expect(((await replay.json()) as { error: string }).error).toContain('Nonce replay');
  });

  it('rejects an unissued nonce before invoking publicClient on POST /verify', async () => {
    const publicClientSpy = vi.fn();
    const localHandler = createStatelessDemoSiwxHandler({
      signingSecret: TEST_SECRET,
      policy: { expectedDomain: 'tuwa.io' },
      verifyOptions: { publicClient: publicClientSpy },
    });

    const message = buildMessage({
      domain: 'tuwa.io',
      address: 'eip155:1:0x1111111111111111111111111111111111111111',
      uri: 'https://tuwa.io',
      version: '1',
      chainId: 'eip155:1',
      nonce: 'unissuednonce99',
      issuedAt: new Date().toISOString(),
    });

    const response = await localHandler.POST(
      new Request('http://localhost/api/siwx/verify', {
        method: 'POST',
        body: JSON.stringify({ message, signature: '0x1234' }),
      }),
    );

    expect(response.status).toBe(401);
    expect(publicClientSpy).not.toHaveBeenCalled();
  });

  it('bounds in-memory usedNonces and fails closed once the cap is reached', async () => {
    const boundedHandler = createStatelessDemoSiwxHandler({
      signingSecret: TEST_SECRET,
      policy: { expectedDomain: 'tuwa.io' },
      demoLimits: { maxUsedNonces: 2 },
    });

    const runVerifyWithFreshNonce = async () => {
      const nonceRes = await boundedHandler.GET(new Request('http://localhost/api/siwx/nonce', { method: 'GET' }));
      const { nonce } = (await nonceRes.json()) as { nonce: string };
      vi.spyOn(serverModule, 'verifySiwxPayload').mockResolvedValueOnce({
        success: true,
        data: {
          nonce,
          address: 'eip155:1:0xDemoAccount',
          chainId: 'eip155:1' as const,
          domain: 'tuwa.io',
          uri: 'https://tuwa.io',
          version: '1' as const,
          issuedAt: new Date().toISOString(),
        },
      });
      return boundedHandler.POST(
        new Request('http://localhost/api/siwx/verify', {
          method: 'POST',
          body: JSON.stringify({ message: 'msg', signature: 'sig' }),
        }),
      );
    };

    expect((await runVerifyWithFreshNonce()).status).toBe(200);
    expect((await runVerifyWithFreshNonce()).status).toBe(200);
    // Third distinct nonce inside the same window must be rejected once maxUsedNonces is full
    expect((await runVerifyWithFreshNonce()).status).toBe(401);
  });

  it('enforces UTF-8 byte payload limits and caps demo token expiry to ttlSeconds', async () => {
    const shortTtlHandler = createStatelessDemoSiwxHandler({
      signingSecret: TEST_SECRET,
      policy: { expectedDomain: 'tuwa.io' },
      cookieOptions: { name: 'siwx-short-demo' },
      ttlSeconds: 60,
    });

    const multibyteBody = JSON.stringify({ message: '€'.repeat(25_000), signature: '0x1234' });
    expect(multibyteBody.length).toBeLessThan(65_536);
    const tooLargeRes = await shortTtlHandler.POST(
      new Request('http://localhost/api/siwx/verify', {
        method: 'POST',
        body: multibyteBody,
      }),
    );
    expect(tooLargeRes.status).toBe(413);

    const nonceRes = await shortTtlHandler.GET(new Request('http://localhost/api/siwx/nonce', { method: 'GET' }));
    const { nonce } = (await nonceRes.json()) as { nonce: string };
    const before = Date.now();
    vi.spyOn(serverModule, 'verifySiwxPayload').mockResolvedValueOnce({
      success: true,
      data: {
        nonce,
        address: 'eip155:1:0xDemoAccount',
        chainId: 'eip155:1' as const,
        domain: 'tuwa.io',
        uri: 'https://tuwa.io',
        version: '1' as const,
        issuedAt: new Date().toISOString(),
        expirationTime: '2099-01-01T00:00:00.000Z',
      },
    });
    const okRes = await shortTtlHandler.POST(
      new Request('http://localhost/api/siwx/verify', {
        method: 'POST',
        body: JSON.stringify({ message: 'msg', signature: 'sig' }),
      }),
    );
    expect(okRes.status).toBe(200);
    const setCookie = okRes.headers.get('Set-Cookie') ?? '';
    expect(Number(/Max-Age=(\d+)/.exec(setCookie)?.[1])).toBeLessThanOrEqual(60);
    const token = /siwx-short-demo=([^;]+)/.exec(setCookie)?.[1];
    const verified = await serverModule.verifyStatelessDemoSession(token, TEST_SECRET, { clockSkewSeconds: 0 });
    expect(Date.parse(verified!.expirationTime!)).toBeLessThanOrEqual(before + 65_000);
  });
});

describe('createSiwxApiHandler (JWT routes)', () => {
  const ISSUER = 'https://app.example.com';
  const session = {
    address: 'eip155:8453:0xAbC0000000000000000000000000000000000001',
    chainId: 'eip155:8453',
    domain: 'app.example.com',
    nonce: 'n1234567',
    issuedAt: new Date().toISOString(),
  };

  async function setup(jwt: Partial<Parameters<typeof createSiwxApiHandler>[0]['jwt']> = {}) {
    const sessionStore = new MemorySiwxSessionStore();
    const nonceStore = new MemorySiwxNonceStore();
    const signingKey = await importSiwxJwtKey({ privateKey: (await generateSiwxJwtKey()).privateJwk });
    const handler = createSiwxApiHandler({
      sessionStore,
      nonceStore,
      policy: { expectedDomain: 'app.example.com' },
      cookieOptions: { name: 'siwx-jwt-test' },
      jwt: { signingKey, issuer: ISSUER, ...jwt },
    });
    return { handler, sessionStore, nonceStore, signingKey };
  }

  const get = (path: string, cookie?: string) =>
    new Request(`http://localhost/api/siwx/${path}`, {
      method: 'GET',
      headers: cookie ? { Cookie: `siwx-jwt-test=${cookie}` } : {},
    });

  it('returns 404 for /token and /jwks without the jwt option', async () => {
    const { GET } = createSiwxApiHandler({
      sessionStore: new MemorySiwxSessionStore(),
      nonceStore: new MemorySiwxNonceStore(),
      policy: { expectedDomain: 'app.example.com' },
    });
    expect((await GET(get('token'))).status).toBe(404);
    expect((await GET(get('jwks'))).status).toBe(404);
  });

  it('returns 401 from /token without a cookie, with an unknown session and with an expired session', async () => {
    const { handler, sessionStore } = await setup();
    const expiredRecord = await sessionStore.create({ session, ttlSeconds: 0 });
    const expiredMessage = await sessionStore.create({
      session: { ...session, expirationTime: new Date(Date.now() - 1000).toISOString() },
      ttlSeconds: 300,
    });

    for (const cookie of [undefined, 'unknown-session-id', expiredRecord.id, expiredMessage.id]) {
      const response = await handler.GET(get('token', cookie));
      expect(response.status).toBe(401);
      expect((await response.json()).error).toBeTruthy();
    }
  });

  it('returns 401 from /token when stored session violates options.policy', async () => {
    const sessionStore = new MemorySiwxSessionStore();
    const nonceStore = new MemorySiwxNonceStore();
    const signingKey = await importSiwxJwtKey({ privateKey: (await generateSiwxJwtKey()).privateJwk });
    const handler = createSiwxApiHandler({
      sessionStore,
      nonceStore,
      cookieOptions: { name: 'siwx-jwt-test' },
      policy: { expectedDomain: 'app.example.com', allowedChainIds: ['eip155:8453'] },
      jwt: { signingKey, issuer: ISSUER },
    });

    const wrongDomain = await sessionStore.create({
      session: { ...session, domain: 'other.example.com' },
      ttlSeconds: 300,
    });
    const wrongChain = await sessionStore.create({
      session: { ...session, chainId: 'eip155:1' },
      ttlSeconds: 300,
    });

    for (const id of [wrongDomain.id, wrongChain.id]) {
      const response = await handler.GET(get('token', id));
      expect(response.status).toBe(401);
      expect(response.headers.get('Cache-Control')).toBe('no-store');
    }
  });

  it('issues a token for the session that verifySiwxJwt accepts with the /jwks response', async () => {
    const { handler, nonceStore } = await setup({ audience: 'cdp' });
    const nonce = 'jwt_flow_nonce_1';
    await nonceStore.issue({ nonce, ttlSeconds: 60 });
    vi.spyOn(serverModule, 'verifySiwxPayload').mockResolvedValueOnce({
      success: true,
      namespace: 'eip155',
      method: 'eip191',
      data: {
        ...session,
        chainId: 'eip155:8453' as const,
        nonce,
        uri: 'https://app.example.com',
        version: '1' as const,
      },
    });
    const verifyResponse = await handler.POST(
      new Request('http://localhost/api/siwx/verify', {
        method: 'POST',
        body: JSON.stringify({ message: 'msg', signature: 'sig' }),
      }),
    );
    const sessionId = /siwx-jwt-test=([^;]+)/.exec(verifyResponse.headers.get('Set-Cookie') ?? '')?.[1];

    const tokenResponse = await handler.GET(get('token', sessionId));
    const jwksResponse = await handler.GET(get('jwks'));
    const { token, expiresAt } = await tokenResponse.json();
    const jwks = await jwksResponse.json();

    expect(tokenResponse.status).toBe(200);
    expect(tokenResponse.headers.get('Cache-Control')).toBe('no-store');
    expect(jwksResponse.headers.get('Cache-Control')).toBe('public, max-age=300');
    expect(expiresAt).toBeGreaterThan(Date.now());
    expect(await verifySiwxJwt(token, { jwks, issuer: ISSUER, audience: 'cdp' })).toMatchObject({
      sub: 'eip155:0xabc0000000000000000000000000000000000001',
      caip10: session.address,
    });
  });

  it('binds the subject to the chain for a session that does not say how it was verified', async () => {
    const { handler, sessionStore } = await setup();
    const record = await sessionStore.create({ session, ttlSeconds: 300 });

    const { token } = await (await handler.GET(get('token', record.id))).json();
    const jwks = await (await handler.GET(get('jwks'))).json();

    expect((await verifySiwxJwt(token, { jwks, issuer: ISSUER }))?.sub).toBe(
      'eip155:8453:0xabc0000000000000000000000000000000000001',
    );
  });

  it('uses bindSubject, jwt.subject and jwt.claims', async () => {
    const bound = await setup();
    const record = await bound.sessionStore.create({ session, ttlSeconds: 300 });
    await bound.sessionStore.bindSubject(record.id, 'user_42');
    const { token: boundToken } = await (await bound.handler.GET(get('token', record.id))).json();
    const boundJwks = await (await bound.handler.GET(get('jwks'))).json();
    expect((await verifySiwxJwt(boundToken, { jwks: boundJwks, issuer: ISSUER }))?.sub).toBe('user_42');

    const custom = await setup({
      subject: (r) => `custom:${r.session.domain}`,
      claims: async () => ({ role: 'member' }),
    });
    const customRecord = await custom.sessionStore.create({ session, ttlSeconds: 300 });
    const { token } = await (await custom.handler.GET(get('token', customRecord.id))).json();
    const jwks = await (await custom.handler.GET(get('jwks'))).json();
    expect(await verifySiwxJwt(token, { jwks, issuer: ISSUER })).toMatchObject({
      sub: 'custom:app.example.com',
      role: 'member',
    });
  });

  it('caps exp by the record expiry', async () => {
    const { handler, sessionStore } = await setup({ ttlSeconds: 3600 });
    const record = await sessionStore.create({ session, ttlSeconds: 120 });
    const { expiresAt } = await (await handler.GET(get('token', record.id))).json();
    expect(expiresAt).toBeLessThanOrEqual(record.expiresAt);
  });

  it('accepts signingKey as a promise and publishes previousKeys', async () => {
    const previous = await generateSiwxJwtKey('RS256');
    const signingKey = importSiwxJwtKey({ privateKey: (await generateSiwxJwtKey()).privateJwk });
    const { GET } = createSiwxApiHandler({
      sessionStore: new MemorySiwxSessionStore(),
      nonceStore: new MemorySiwxNonceStore(),
      policy: { expectedDomain: 'app.example.com' },
      jwt: { signingKey, previousKeys: [previous.publicJwk], issuer: ISSUER },
    });
    const jwks = await (await GET(get('jwks'))).json();
    expect(jwks.keys.map((key: { kid: string }) => key.kid)).toEqual([(await signingKey).kid, previous.kid]);
  });

  it('throws on an empty issuer and ttlSeconds 0', async () => {
    const signingKey = await importSiwxJwtKey({ privateKey: (await generateSiwxJwtKey()).privateJwk });
    const options = {
      sessionStore: new MemorySiwxSessionStore(),
      nonceStore: new MemorySiwxNonceStore(),
      policy: { expectedDomain: 'app.example.com' },
    };
    expect(() => createSiwxApiHandler({ ...options, jwt: { signingKey, issuer: '' } })).toThrow(TypeError);
    expect(() => createSiwxApiHandler({ ...options, jwt: { signingKey, issuer: ISSUER, ttlSeconds: 0 } })).toThrow(
      RangeError,
    );
  });
});
