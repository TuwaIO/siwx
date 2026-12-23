import { describe, expect, it } from 'vitest';

import { getSiwxServerSession, MemorySiwxSessionStore, signStatelessDemoSession } from './server';
import type { SiwxSession } from './types';

const TEST_SECRET = '0123456789abcdef0123456789abcdef';

const sampleSession: SiwxSession = {
  address: 'eip155:1:0x1234567890123456789012345678901234567890',
  chainId: 'eip155:1',
  domain: 'app.tuwa.io',
  nonce: 'abc12345',
  issuedAt: new Date().toISOString(),
};

describe('getSiwxServerSession()', () => {
  describe('Durable Profile (sessionStore)', () => {
    it('resolves session from Next.js cookies() object', async () => {
      const sessionStore = new MemorySiwxSessionStore({ allowInProduction: true });
      const record = await sessionStore.create({ session: sampleSession, ttlSeconds: 3600 });

      const mockCookies = {
        get(name: string) {
          if (name === 'siwx-session-v2') return { value: record.id };
          return undefined;
        },
      };

      const session = await getSiwxServerSession({
        cookieSource: mockCookies,
        sessionStore,
      });

      expect(session).toEqual(sampleSession);
    });

    it('resolves session from raw Cookie header string', async () => {
      const sessionStore = new MemorySiwxSessionStore({ allowInProduction: true });
      const record = await sessionStore.create({ session: sampleSession, ttlSeconds: 3600 });

      const cookieHeader = `other=123; siwx-session-v2=${record.id}; test=abc`;

      const session = await getSiwxServerSession({
        cookieSource: cookieHeader,
        sessionStore,
      });

      expect(session).toEqual(sampleSession);
    });

    it('resolves session from standard Web API Request', async () => {
      const sessionStore = new MemorySiwxSessionStore({ allowInProduction: true });
      const record = await sessionStore.create({ session: sampleSession, ttlSeconds: 3600 });

      const req = new Request('https://app.tuwa.io/api/action', {
        headers: {
          cookie: `siwx-session-v2=${record.id}`,
        },
      });

      const session = await getSiwxServerSession({
        cookieSource: req,
        sessionStore,
      });

      expect(session).toEqual(sampleSession);
    });

    it('supports custom cookieName', async () => {
      const sessionStore = new MemorySiwxSessionStore({ allowInProduction: true });
      const record = await sessionStore.create({ session: sampleSession, ttlSeconds: 3600 });

      const mockCookies = {
        get(name: string) {
          if (name === 'custom_auth_cookie') return { value: record.id };
          return undefined;
        },
      };

      const session = await getSiwxServerSession({
        cookieSource: mockCookies,
        cookieName: 'custom_auth_cookie',
        sessionStore,
      });

      expect(session).toEqual(sampleSession);
    });

    it('enforces verification policy on retrieved session', async () => {
      const sessionStore = new MemorySiwxSessionStore({ allowInProduction: true });
      const record = await sessionStore.create({ session: sampleSession, ttlSeconds: 3600 });

      const mockCookies = {
        get: () => ({ value: record.id }),
      };

      // Allowed domain matches
      const validSession = await getSiwxServerSession({
        cookieSource: mockCookies,
        sessionStore,
        policy: { expectedDomain: 'app.tuwa.io' },
      });
      expect(validSession).toEqual(sampleSession);

      // Domain mismatch fails
      const invalidSession = await getSiwxServerSession({
        cookieSource: mockCookies,
        sessionStore,
        policy: { expectedDomain: 'malicious.com' },
      });
      expect(invalidSession).toBeNull();
    });

    it('returns null if session not found or expired in store', async () => {
      const sessionStore = new MemorySiwxSessionStore({ allowInProduction: true });

      const mockCookies = {
        get: () => ({ value: 'non-existent-id' }),
      };

      const session = await getSiwxServerSession({
        cookieSource: mockCookies,
        sessionStore,
      });

      expect(session).toBeNull();
    });

    it('returns null when durable session expirationTime has passed despite remaining store TTL', async () => {
      const sessionStore = new MemorySiwxSessionStore({ allowInProduction: true });
      const record = await sessionStore.create({
        session: {
          ...sampleSession,
          expirationTime: new Date(Date.now() - 60_000).toISOString(),
        },
        ttlSeconds: 604_800,
      });

      const session = await getSiwxServerSession({
        cookieSource: `siwx-session-v2=${record.id}`,
        sessionStore,
      });

      expect(session).toBeNull();
    });

    it('reads only the Cookie header from Headers instances so a custom header cannot spoof a session cookie', async () => {
      const sessionStore = new MemorySiwxSessionStore({ allowInProduction: true });
      const realRecord = await sessionStore.create({ session: sampleSession, ttlSeconds: 3600 });
      const attackerSession: SiwxSession = {
        ...sampleSession,
        address: 'eip155:1:0x9999999999999999999999999999999999999999',
      };
      const attackerRecord = await sessionStore.create({ session: attackerSession, ttlSeconds: 3600 });

      // Spoofed HTTP header named after the session cookie without a real Cookie header must resolve to null
      const spoofOnlyHeaders = new Headers({
        'siwx-session-v2': attackerRecord.id,
      });
      expect(
        await getSiwxServerSession({
          cookieSource: spoofOnlyHeaders,
          sessionStore,
        }),
      ).toBeNull();

      // When both exist, only the Cookie header is consulted
      const mixedHeaders = new Headers({
        'siwx-session-v2': attackerRecord.id,
        cookie: `siwx-session-v2=${realRecord.id}`,
      });
      expect(
        await getSiwxServerSession({
          cookieSource: mixedHeaders,
          sessionStore,
        }),
      ).toEqual(sampleSession);
    });
  });

  describe('Stateless Demo Profile (signingSecret)', () => {
    it('resolves session from valid HMAC signed demo token in cookie', async () => {
      const token = await signStatelessDemoSession(sampleSession, TEST_SECRET, 1800);

      const mockCookies = {
        get: () => ({ value: token }),
      };

      const session = await getSiwxServerSession({
        cookieSource: mockCookies,
        signingSecret: TEST_SECRET,
      });

      expect(session?.address).toBe(sampleSession.address);
      expect(session?.chainId).toBe(sampleSession.chainId);
      expect(session?.domain).toBe(sampleSession.domain);
    });

    it('returns null if demo token signature is invalid', async () => {
      const token = await signStatelessDemoSession(sampleSession, TEST_SECRET, 1800);
      const tampered = token.slice(0, -5) + 'xxxxx';

      const mockCookies = {
        get: () => ({ value: tampered }),
      };

      const session = await getSiwxServerSession({
        cookieSource: mockCookies,
        signingSecret: TEST_SECRET,
      });

      expect(session).toBeNull();
    });

    it('returns null if demo token signed with a different secret', async () => {
      const token = await signStatelessDemoSession(sampleSession, TEST_SECRET, 1800);
      const wrongSecret = 'wrongsecretwrongsecretwrongsecret!';

      const mockCookies = {
        get: () => ({ value: token }),
      };

      const session = await getSiwxServerSession({
        cookieSource: mockCookies,
        signingSecret: wrongSecret,
      });

      expect(session).toBeNull();
    });
  });

  describe('Edge cases and empty inputs', () => {
    it('returns null for a signed-out visitor whose browser holds a cookie named "cookie"', async () => {
      const cookies = new Map([['cookie', { name: 'cookie', value: 'accepted' }]]);
      const session = await getSiwxServerSession({
        cookieSource: { get: (name: string) => cookies.get(name) },
        sessionStore: new MemorySiwxSessionStore(),
      });
      expect(session).toBeNull();
    });

    it('reads the Cookie header from an object that gives headers by their names', async () => {
      const sessionStore = new MemorySiwxSessionStore();
      const record = await sessionStore.create({ session: sampleSession, ttlSeconds: 3600 });
      const headers: Record<string, string> = { cookie: `theme=dark; siwx-session-v2=${record.id}` };
      const session = await getSiwxServerSession({
        cookieSource: { get: (name: string) => headers[name] ?? null },
        sessionStore,
      });
      expect(session).toEqual(sampleSession);
    });

    it('returns null if cookieSource is null or undefined', async () => {
      const session = await getSiwxServerSession({
        cookieSource: null,
        signingSecret: TEST_SECRET,
      });
      expect(session).toBeNull();
    });

    it('returns null if neither sessionStore nor signingSecret provided', async () => {
      const mockCookies = {
        get: () => ({ value: 'some-value' }),
      };
      const session = await getSiwxServerSession({
        cookieSource: mockCookies,
      });
      expect(session).toBeNull();
    });
  });

  describe('Solana chain IDs', () => {
    const devnet = 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1';
    const solanaSession: SiwxSession = {
      ...sampleSession,
      address: 'solana:devnet:4sGjMW1sUnHzSxGspuhpqLDx6wiyjNtZAMdL4VZHirAn',
      chainId: 'solana:devnet',
    };

    it('keeps a durable session signed for a cluster name when the policy lists its genesis-hash ID', async () => {
      const sessionStore = new MemorySiwxSessionStore({ allowInProduction: true });
      const record = await sessionStore.create({ session: solanaSession, ttlSeconds: 3600 });

      const session = await getSiwxServerSession({
        cookieSource: `siwx-session-v2=${record.id}`,
        sessionStore,
        policy: { allowedChainIds: [devnet] },
      });

      expect(session).toEqual(solanaSession);
    });

    it('keeps a demo token signed for a cluster name when the policy lists its genesis-hash ID', async () => {
      const token = await signStatelessDemoSession(solanaSession, TEST_SECRET, 1800);

      const session = await getSiwxServerSession({
        cookieSource: `siwx-session-v2=${token}`,
        signingSecret: TEST_SECRET,
        policy: { allowedChainIds: [devnet] },
      });

      expect(session?.chainId).toBe('solana:devnet');
    });
  });
});
