import { buildMessage, generateNonce } from '@tuwaio/siwx-core';
import type { PublicClient } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { describe, expect, it, vi } from 'vitest';

import { bytesToBase64Url, utf8ToBase64Url } from './encoding';
import {
  createClearCookie,
  createSessionCookie,
  generateServerNonce,
  isStoredSessionValid,
  issueStatelessDemoNonce,
  MemorySiwxNonceStore,
  MemorySiwxSessionStore,
  parseCookie,
  signStatelessDemoSession,
  toSession,
  verifySiwxPayload,
  verifyStatelessDemoNonce,
  verifyStatelessDemoSession,
} from './server';
import type { SiwxSession } from './types';

const TEST_SECRET = '0123456789abcdef0123456789abcdef'; // 32 characters

/** Helper to generate a valid signed EVM payload. */
async function createEvmPayload(overrides: Partial<Parameters<typeof buildMessage>[0]> = {}) {
  const privateKey = generatePrivateKey();
  const account = privateKeyToAccount(privateKey);
  const nonce = generateNonce();

  const message = buildMessage({
    domain: 'app.tuwa.io',
    address: `eip155:1:${account.address}`,
    uri: 'https://app.tuwa.io',
    version: '1',
    chainId: 'eip155:1',
    nonce,
    issuedAt: new Date().toISOString(),
    ...overrides,
  });

  const signature = await account.signMessage({ message });
  return { message, signature, account, nonce };
}

describe('verifySiwxPayload()', () => {
  it('successfully verifies a valid EVM payload and returns session data', async () => {
    const { message, signature, account } = await createEvmPayload();

    const result = await verifySiwxPayload({ message, signature });

    expect(result.success).toBe(true);
    expect(result.namespace).toBe('eip155');
    expect(result.method).toBe('eip191');
    expect(result.data?.address).toBe(`eip155:1:${account.address}`);
    expect(result.data?.domain).toBe('app.tuwa.io');
  });

  it('rejects verification if nonce is present in usedNonces set (replay protection)', async () => {
    const { message, signature, nonce } = await createEvmPayload();

    const usedNonces = new Set<string>([nonce]);

    const result = await verifySiwxPayload({ message, signature }, { usedNonces });

    expect(result.success).toBe(false);
    expect(result.error).toContain('Nonce has already been used');
  });

  it('rejects verification if message has expired', async () => {
    const { message, signature } = await createEvmPayload({
      expirationTime: '2020-01-01T00:00:00.000Z',
    });

    const result = await verifySiwxPayload({ message, signature });

    expect(result.success).toBe(false);
    expect(result.error).toContain('expired');
  });

  it('applies the policy clock skew to expirationTime', async () => {
    const { message, signature } = await createEvmPayload({
      issuedAt: new Date(Date.now() - 60 * 1000).toISOString(),
      expirationTime: new Date(Date.now() - 30 * 1000).toISOString(),
    });

    const withDefaultSkew = await verifySiwxPayload({ message, signature });
    expect(withDefaultSkew.success).toBe(true);

    const withoutSkew = await verifySiwxPayload({ message, signature }, { policy: { clockSkewSeconds: 0 } });
    expect(withoutSkew.success).toBe(false);
    expect(withoutSkew.error).toContain('expired');
  });

  it('allows expired message if skipExpiration: true is specified', async () => {
    const { message, signature } = await createEvmPayload({
      expirationTime: '2020-01-01T00:00:00.000Z',
    });

    const result = await verifySiwxPayload({ message, signature }, { skipExpiration: true });

    expect(result.success).toBe(true);
  });

  it('enforces verification policy on payload', async () => {
    const { message, signature } = await createEvmPayload();

    const validResult = await verifySiwxPayload({ message, signature }, { policy: { expectedDomain: 'app.tuwa.io' } });
    expect(validResult.success).toBe(true);

    const invalidResult = await verifySiwxPayload(
      { message, signature },
      { policy: { expectedDomain: 'different.io' } },
    );
    expect(invalidResult.success).toBe(false);
    expect(invalidResult.error).toContain('Domain mismatch');
  });

  it('checks a smart contract wallet with the client of the chain it signed on', async () => {
    const wallet = '0x1111111111111111111111111111111111111111';
    const message = buildMessage({
      domain: 'app.tuwa.io',
      address: `eip155:8453:${wallet}`,
      uri: 'https://app.tuwa.io',
      version: '1',
      chainId: 'eip155:8453',
      nonce: generateNonce(),
      issuedAt: new Date().toISOString(),
    });
    const call = vi.fn(async () => ({ data: '0x01' as const }));
    const request = vi.fn(async () => {
      await call();
      return '0x01' as const;
    });
    const base = { chain: { id: 8453 }, call, request } as unknown as PublicClient;
    const clients = vi.fn((chainId: number) => (chainId === 8453 ? base : undefined));

    const result = await verifySiwxPayload({ message, signature: `0x${'ab'.repeat(65)}` }, { publicClient: clients });

    expect(result).toMatchObject({ success: true, namespace: 'eip155', method: 'eip1271' });
    expect(clients).toHaveBeenCalledWith(8453);
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('rejects verification if signature is invalid or tampered', async () => {
    const { message } = await createEvmPayload();

    const result = await verifySiwxPayload({
      message,
      signature: '0x' + '00'.repeat(65),
    });

    expect(result.success).toBe(false);
  });
});

describe('toSession()', () => {
  it('keeps how the signature was verified, when given', async () => {
    const { message, signature } = await createEvmPayload();
    const { data } = await verifySiwxPayload({ message, signature });

    expect(toSession(data!, 'eip1271').verificationMethod).toBe('eip1271');
    expect(toSession(data!)).not.toHaveProperty('verificationMethod');
  });
});

describe('signStatelessDemoSession() and verifyStatelessDemoSession()', () => {
  const sampleSession: SiwxSession = {
    address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
    chainId: 'eip155:1',
    domain: 'app.tuwa.io',
    nonce: 'a4f3b2c1d0e5f678',
    issuedAt: new Date().toISOString(),
    expirationTime: new Date(Date.now() + 1800 * 1000).toISOString(),
  };

  it('signs and verifies a valid stateless demo token', async () => {
    const token = await signStatelessDemoSession(sampleSession, TEST_SECRET);
    expect(token).toContain('.');

    const verified = await verifyStatelessDemoSession(token, TEST_SECRET);
    expect(verified).not.toBeNull();
    expect(verified?.address).toBe(sampleSession.address);
    expect(verified?.domain).toBe(sampleSession.domain);
    expect(verified?.chainId).toBe(sampleSession.chainId);
  });

  it('rejects token signed with a different secret', async () => {
    const token = await signStatelessDemoSession(sampleSession, TEST_SECRET);
    const otherSecret = 'fedcba9876543210fedcba9876543210';

    const verified = await verifyStatelessDemoSession(token, otherSecret);
    expect(verified).toBeNull();
  });

  it('rejects tampered token payload or signature', async () => {
    const token = await signStatelessDemoSession(sampleSession, TEST_SECRET);
    const [payload, sig] = token.split('.');
    const tamperedToken = `${payload}x.${sig}`;

    const verified = await verifyStatelessDemoSession(tamperedToken, TEST_SECRET);
    expect(verified).toBeNull();
  });

  it('rejects expired demo token', async () => {
    const expiredSession: SiwxSession = {
      ...sampleSession,
      expirationTime: new Date(Date.now() - 5000).toISOString(),
    };

    const token = await signStatelessDemoSession(expiredSession, TEST_SECRET, 1);
    const verified = await verifyStatelessDemoSession(token, TEST_SECRET, { clockSkewSeconds: 0 });
    expect(verified).toBeNull();
  });

  it('rejects short secret (< 32 characters)', async () => {
    await expect(signStatelessDemoSession(sampleSession, 'too-short-secret')).rejects.toThrow('at least 32 characters');
  });

  it('caps session.expirationTime to ttlSeconds when signing stateless demo tokens', async () => {
    const farFutureSession: SiwxSession = {
      ...sampleSession,
      expirationTime: '2099-01-01T00:00:00.000Z',
    };

    const before = Date.now();
    const token = await signStatelessDemoSession(farFutureSession, TEST_SECRET, 60);
    const verified = await verifyStatelessDemoSession(token, TEST_SECRET, { clockSkewSeconds: 0 });

    expect(verified).not.toBeNull();
    const effectiveExpiry = Date.parse(verified!.expirationTime!);
    expect(effectiveExpiry).toBeLessThanOrEqual(before + 65_000);
    expect(effectiveExpiry).toBeGreaterThanOrEqual(before + 55_000);
  });

  it('preserves a shorter session.expirationTime below ttlSeconds', async () => {
    const shortExpiry = new Date(Date.now() + 30_000).toISOString();
    const token = await signStatelessDemoSession({ ...sampleSession, expirationTime: shortExpiry }, TEST_SECRET, 1800);
    const verified = await verifyStatelessDemoSession(token, TEST_SECRET, { clockSkewSeconds: 0 });

    expect(verified?.expirationTime).toBe(shortExpiry);
  });

  it('rejects empty or non-finite session.expirationTime when signing stateless demo tokens', async () => {
    await expect(signStatelessDemoSession({ ...sampleSession, expirationTime: '' }, TEST_SECRET, 60)).rejects.toThrow(
      'Invalid session expirationTime',
    );
    await expect(
      signStatelessDemoSession({ ...sampleSession, expirationTime: '   ' }, TEST_SECRET, 60),
    ).rejects.toThrow('Invalid session expirationTime');
    await expect(
      signStatelessDemoSession({ ...sampleSession, expirationTime: 'not-a-timestamp' }, TEST_SECRET, 60),
    ).rejects.toThrow('Invalid session expirationTime');
  });

  it('rejects validly signed stateless demo tokens with empty expirationTime or missing required expirationTime', async () => {
    const signRawPayload = async (payloadObj: Record<string, unknown>) => {
      const payloadBase64 = utf8ToBase64Url(JSON.stringify(payloadObj));
      const key = await globalThis.crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(TEST_SECRET),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
      );
      const sig = await globalThis.crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadBase64));
      return `${payloadBase64}.${bytesToBase64Url(new Uint8Array(sig))}`;
    };

    const emptyExpiryToken = await signRawPayload({
      version: 1,
      mode: 'demo',
      sessionId: 'sess_empty_exp',
      address: sampleSession.address,
      chainId: sampleSession.chainId,
      domain: sampleSession.domain,
      nonce: sampleSession.nonce,
      issuedAt: sampleSession.issuedAt,
      expirationTime: '',
    });
    expect(await verifyStatelessDemoSession(emptyExpiryToken, TEST_SECRET)).toBeNull();
    expect(await verifyStatelessDemoSession(emptyExpiryToken, TEST_SECRET, { requireExpirationTime: true })).toBeNull();

    const missingExpiryToken = await signRawPayload({
      version: 1,
      mode: 'demo',
      sessionId: 'sess_missing_exp',
      address: sampleSession.address,
      chainId: sampleSession.chainId,
      domain: sampleSession.domain,
      nonce: sampleSession.nonce,
      issuedAt: sampleSession.issuedAt,
    });
    expect(
      await verifyStatelessDemoSession(missingExpiryToken, TEST_SECRET, { requireExpirationTime: true }),
    ).toBeNull();
  });
});

describe('issueStatelessDemoNonce() and verifyStatelessDemoNonce()', () => {
  it('issues a CAIP-122 compatible nonce that verifies with the same secret', async () => {
    const nonce = await issueStatelessDemoNonce(TEST_SECRET);

    expect(nonce).toMatch(/^[0-9a-f]{106}$/);
    expect(await verifyStatelessDemoNonce(nonce, TEST_SECRET)).toBe(true);
  });

  it('rejects nonces signed with another secret, tampered or expired', async () => {
    const nonce = await issueStatelessDemoNonce(TEST_SECRET);
    const tampered = `${nonce.slice(0, 10)}${nonce[10] === 'a' ? 'b' : 'a'}${nonce.slice(11)}`;
    const expired = await issueStatelessDemoNonce(TEST_SECRET, -1);

    expect(await verifyStatelessDemoNonce(nonce, '9999999999abcdef0123456789abcdef')).toBe(false);
    expect(await verifyStatelessDemoNonce(tampered, TEST_SECRET)).toBe(false);
    expect(await verifyStatelessDemoNonce(expired, TEST_SECRET)).toBe(false);
    expect(await verifyStatelessDemoNonce(generateServerNonce(), TEST_SECRET)).toBe(false);
  });

  it('rejects short secrets when issuing', async () => {
    await expect(issueStatelessDemoNonce('short')).rejects.toThrow('at least 32 characters');
  });
});

describe('MemorySiwxSessionStore and MemorySiwxNonceStore', () => {
  it('handles session lifecycle in MemorySiwxSessionStore', async () => {
    const store = new MemorySiwxSessionStore();
    const session: SiwxSession = {
      address: 'eip155:1:0x123',
      chainId: 'eip155:1',
      domain: 'tuwa.io',
      nonce: '12345678',
      issuedAt: new Date().toISOString(),
    };

    const record = await store.create({ session, ttlSeconds: 300 });
    expect(record.id).toBeTruthy();

    const fetched = await store.get(record.id);
    expect(fetched?.session.address).toBe('eip155:1:0x123');

    const bound = await store.bindSubject(record.id, 'user_999');
    expect(bound).toBe(true);

    const fetchedBound = await store.get(record.id);
    expect(fetchedBound?.subjectId).toBe('user_999');

    await store.revoke(record.id);
    const deleted = await store.get(record.id);
    expect(deleted).toBeNull();
  });

  it('handles single-use nonce consumption in MemorySiwxNonceStore', async () => {
    const store = new MemorySiwxNonceStore();
    const nonce = 'nonce_abc12345';

    await store.issue({ nonce, ttlSeconds: 60 });

    const firstConsume = await store.consume({ nonce });
    expect(firstConsume).toBe(true);

    // Replay attempt must return false
    const replayConsume = await store.consume({ nonce });
    expect(replayConsume).toBe(false);
  });

  it('bounds stored unconsumed nonces to maxEntries by evicting oldest entries', async () => {
    const store = new MemorySiwxNonceStore({ maxEntries: 2 });
    await store.issue({ nonce: 'nonce_one_12345', ttlSeconds: 60 });
    await store.issue({ nonce: 'nonce_two_12345', ttlSeconds: 60 });
    await store.issue({ nonce: 'nonce_three_123', ttlSeconds: 60 });

    expect(await store.consume({ nonce: 'nonce_one_12345' })).toBe(false);
    expect(await store.consume({ nonce: 'nonce_two_12345' })).toBe(true);
    expect(await store.consume({ nonce: 'nonce_three_123' })).toBe(true);
  });

  it('falls back to a finite default cap when maxEntries is NaN or Infinity', () => {
    const nanStore = new MemorySiwxNonceStore({ maxEntries: Number.NaN });
    const infStore = new MemorySiwxNonceStore({ maxEntries: Number.POSITIVE_INFINITY });
    expect(Number.isFinite((nanStore as unknown as { maxEntries: number }).maxEntries)).toBe(true);
    expect((nanStore as unknown as { maxEntries: number }).maxEntries).toBeGreaterThan(0);
    expect(Number.isFinite((infStore as unknown as { maxEntries: number }).maxEntries)).toBe(true);
    expect((infStore as unknown as { maxEntries: number }).maxEntries).toBeGreaterThan(0);
  });

  it('rejects stored session records with non-finite expiresAt in isStoredSessionValid', () => {
    const baseRecord = {
      id: 'sess-1',
      session: {
        address: 'eip155:1:0x123',
        chainId: 'eip155:1',
        domain: 'tuwa.io',
        nonce: '12345678',
        issuedAt: new Date().toISOString(),
      },
      createdAt: Date.now(),
    };
    expect(isStoredSessionValid({ ...baseRecord, expiresAt: Number.NaN })).toBe(false);
    expect(isStoredSessionValid({ ...baseRecord, expiresAt: Number.POSITIVE_INFINITY })).toBe(false);
    expect(isStoredSessionValid({ ...baseRecord, expiresAt: Number.NEGATIVE_INFINITY })).toBe(false);
  });
});

describe('Cookie helpers', () => {
  it('creates secure session cookie and parses it', () => {
    const header = createSessionCookie('test_session_id', {
      name: 'siwx-session-v2',
      maxAge: 3600,
    });

    expect(header).toContain('siwx-session-v2=test_session_id');
    expect(header).toContain('HttpOnly');
    expect(header).toContain('SameSite=Strict');

    const parsed = parseCookie(`foo=bar; siwx-session-v2=test_session_id; baz=1`, 'siwx-session-v2');
    expect(parsed).toBe('test_session_id');
  });

  it('creates clear cookie', () => {
    const clearHeader = createClearCookie({ name: 'siwx-session-v2' });
    expect(clearHeader).toContain('siwx-session-v2=');
    expect(clearHeader).toContain('Max-Age=0');
  });

  it('parses cookies separated without spaces and ignores prototype properties', () => {
    expect(parseCookie('a=1;siwx-session-v2=tok123;b=2', 'siwx-session-v2')).toBe('tok123');
    expect(parseCookie('a=1 ;  siwx-session-v2=tok456 ', 'siwx-session-v2')).toBe('tok456');
    expect(parseCookie('a=1;b=2', 'toString')).toBeNull();
    expect(parseCookie('a=1;b=2', 'constructor')).toBeNull();
    expect(parseCookie('malformed_pair', 'malformed_pair')).toBeNull();
  });

  it('keeps the first matching cookie per RFC 6265 so trailing duplicates cannot shadow it', () => {
    expect(parseCookie('siwx-session-v2=first_tok; siwx-session-v2=shadow_tok', 'siwx-session-v2')).toBe('first_tok');
    expect(parseCookie('a=1; siwx-session-v2=host_tok; b=2; siwx-session-v2=parent_tok', 'siwx-session-v2')).toBe(
      'host_tok',
    );
  });
});

describe('generateServerNonce()', () => {
  it('generates a 32-character hex nonce', () => {
    const nonce = generateServerNonce();
    expect(nonce).toHaveLength(32);
    expect(/^[0-9a-f]+$/.test(nonce)).toBe(true);
  });
});
