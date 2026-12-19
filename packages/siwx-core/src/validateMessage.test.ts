import { describe, expect, it } from 'vitest';

import type { SiwxMessageFields } from './types';
import { generateNonce, validateMessage } from './validateMessage';

/** A fully valid message baseline. Future-dated expiration avoids flakiness. */
const VALID_FIELDS: SiwxMessageFields = {
  domain: 'app.tuwa.io',
  address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
  uri: 'https://app.tuwa.io',
  version: '1',
  chainId: 'eip155:1',
  nonce: 'a4f3b2c1d0e5f678',
  issuedAt: '2026-08-06T08:00:00.000Z',
  expirationTime: '2099-01-01T00:00:00.000Z',
};

describe('validateMessage()', () => {
  it('returns valid: true for a fully valid message', () => {
    const result = validateMessage(VALID_FIELDS);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('returns valid: true for minimal fields (no optional fields)', () => {
    const minimal = { ...VALID_FIELDS, expirationTime: undefined };
    const result = validateMessage(minimal);
    expect(result.valid).toBe(true);
  });

  describe('domain validation', () => {
    it('fails on empty domain', () => {
      const result = validateMessage({ ...VALID_FIELDS, domain: '' });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('domain'))).toBe(true);
    });

    it('fails on a domain with characters outside an RFC 3986 authority', () => {
      for (const domain of ['app tuwa.io', '\uFFFDsolana offchain\u0001app.tuwa.io', 'app.tuwa.io/path']) {
        const result = validateMessage({ ...VALID_FIELDS, domain });
        expect(result.valid, domain).toBe(false);
        expect(result.errors.some((e) => e.includes('domain'))).toBe(true);
      }
    });

    it('accepts a host with a port, an IP literal and userinfo', () => {
      for (const domain of ['localhost:3000', '[::1]:3000', 'user@app.tuwa.io']) {
        expect(validateMessage({ ...VALID_FIELDS, domain }).valid, domain).toBe(true);
      }
    });

    it('fails on domain containing newline or carriage return', () => {
      for (const domain of ['app.tuwa.io\nevil.com', 'app.tuwa.io\revil.com']) {
        const result = validateMessage({ ...VALID_FIELDS, domain });
        expect(result.valid, domain).toBe(false);
        expect(result.errors.some((e) => e.includes('newline'))).toBe(true);
      }
    });
  });

  describe('address validation', () => {
    it('fails on a plain EVM address without CAIP-10 namespace', () => {
      const result = validateMessage({
        ...VALID_FIELDS,
        address: '0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('address'))).toBe(true);
    });

    it('fails on a two-segment address (missing account part)', () => {
      const result = validateMessage({ ...VALID_FIELDS, address: 'eip155:1' });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('address'))).toBe(true);
    });

    it('fails on an account that is not an address of its chain', () => {
      for (const address of [
        'eip155:1:0x1234',
        'eip155:1:4sGjMW1sRLRbt4zvMKXQc9oFKhfffJyEBscCNVS1NTLG',
        'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
      ]) {
        const result = validateMessage({ ...VALID_FIELDS, address });
        expect(result.valid).toBe(false);
        expect(result.errors.some((e) => e.includes('address'))).toBe(true);
      }
    });

    it('accepts a valid Solana CAIP-10 address', () => {
      const result = validateMessage({
        ...VALID_FIELDS,
        address: 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp:4sGjMW1sRLRbt4zvMKXQc9oFKhfffJyEBscCNVS1NTLG',
        chainId: 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
        // Skip future expiry just for this test
        expirationTime: undefined,
      });
      expect(result.valid).toBe(true);
    });
  });

  describe('URI validation', () => {
    it('fails on a non-HTTP URI', () => {
      const result = validateMessage({ ...VALID_FIELDS, uri: 'ipfs://example' });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('uri'))).toBe(true);
    });

    it('fails on an empty URI', () => {
      const result = validateMessage({ ...VALID_FIELDS, uri: '' });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('uri'))).toBe(true);
    });

    it('fails on URI containing carriage return or newline', () => {
      for (const uri of ['https://app.tuwa.io\revil', 'https://app.tuwa.io\nevil']) {
        const result = validateMessage({ ...VALID_FIELDS, uri });
        expect(result.valid, uri).toBe(false);
        expect(result.errors.some((e) => e.includes('uri'))).toBe(true);
      }
    });

    it('accepts an HTTPS URI', () => {
      const result = validateMessage({ ...VALID_FIELDS, uri: 'https://secure.tuwa.io', expirationTime: undefined });
      expect(result.valid).toBe(true);
    });
  });

  describe('version validation', () => {
    it('fails when version is not "1"', () => {
      // Force invalid version via type cast for testing
      const result = validateMessage({ ...VALID_FIELDS, version: '2' as '1' });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('version'))).toBe(true);
    });
  });

  describe('chainId validation', () => {
    it('fails on a chainId without a namespace separator', () => {
      const result = validateMessage({ ...VALID_FIELDS, chainId: 'eip155' as `eip155:${string}` });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('chainId'))).toBe(true);
    });

    it('fails on a chainId outside the CAIP-2 grammar', () => {
      for (const chainId of ['ab:1', 'EIP155:1', `eip155:${'1'.repeat(33)}`]) {
        const result = validateMessage({ ...VALID_FIELDS, chainId: chainId as `eip155:${string}` });
        expect(result.valid).toBe(false);
        expect(result.errors.some((e) => e.includes('chainId'))).toBe(true);
      }
    });

    it('accepts a valid Solana chainId', () => {
      const result = validateMessage({
        ...VALID_FIELDS,
        chainId: 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
        address: 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp:4sGjMW1sRLRbt4zvMKXQc9oFKhfffJyEBscCNVS1NTLG',
        expirationTime: undefined,
      });
      expect(result.valid).toBe(true);
    });
  });

  // The signature of a contract wallet is checked on the chain of `chainId`, and the account says whose session it is: with two chains a
  // wallet of one network signed in as the same address of another, where it may have other owners
  describe('the chain of the account', () => {
    it('fails on an account of another chain than the message', () => {
      for (const chainId of ['eip155:8453', 'eip155:10', 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'] as const) {
        const result = validateMessage({ ...VALID_FIELDS, chainId });
        expect(result.valid).toBe(false);
        expect(result.errors).toEqual([expect.stringContaining('eip155:1')]);
        expect(result.errors[0]).toContain(chainId);
      }
    });

    it('takes a Solana cluster under its name and under its genesis hash for one chain', () => {
      const address = '4sGjMW1sRLRbt4zvMKXQc9oFKhfffJyEBscCNVS1NTLG';
      const genesis = 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1' as const;
      const named = { ...VALID_FIELDS, address: `solana:devnet:${address}`, chainId: genesis };
      const hashed = { ...VALID_FIELDS, address: `${genesis}:${address}`, chainId: 'solana:devnet' as const };
      expect(validateMessage(named).errors).toEqual([]);
      expect(validateMessage(hashed).errors).toEqual([]);
      expect(validateMessage({ ...named, chainId: 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp' }).valid).toBe(false);
    });

    it('is not asked of an account or a chain that is none', () => {
      expect(validateMessage({ ...VALID_FIELDS, address: '0x1234' }).errors).toHaveLength(1);
      expect(validateMessage({ ...VALID_FIELDS, chainId: 'eip155' as `eip155:${string}` }).errors).toHaveLength(1);
    });
  });

  describe('nonce validation', () => {
    it('fails when nonce is shorter than 8 characters', () => {
      const result = validateMessage({ ...VALID_FIELDS, nonce: 'abc' });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('nonce'))).toBe(true);
    });

    it('fails when nonce contains non-alphanumeric characters', () => {
      const result = validateMessage({ ...VALID_FIELDS, nonce: 'abc-def-xyz!' });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('nonce'))).toBe(true);
    });

    it('accepts an 8+ character alphanumeric nonce', () => {
      const result = validateMessage({ ...VALID_FIELDS, nonce: 'abcd1234', expirationTime: undefined });
      expect(result.valid).toBe(true);
    });
  });

  describe('issuedAt validation', () => {
    it('fails when issuedAt is not ISO 8601', () => {
      const result = validateMessage({ ...VALID_FIELDS, issuedAt: '2026/08/06 08:00:00' });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('issuedAt'))).toBe(true);
    });

    it('fails when issuedAt is an invalid date string', () => {
      const result = validateMessage({ ...VALID_FIELDS, issuedAt: 'not-a-date' });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('issuedAt'))).toBe(true);
    });
  });

  describe('expirationTime validation', () => {
    it('fails when expirationTime is in the past', () => {
      const result = validateMessage({
        ...VALID_FIELDS,
        expirationTime: '2020-01-01T00:00:00.000Z',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.toLowerCase().includes('expir'))).toBe(true);
    });

    it('fails when expirationTime format is invalid', () => {
      const result = validateMessage({ ...VALID_FIELDS, expirationTime: '08-06-2026' });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('expirationTime'))).toBe(true);
    });

    it('accepts a valid future expirationTime', () => {
      const result = validateMessage({
        ...VALID_FIELDS,
        expirationTime: '2099-12-31T23:59:59.999Z',
      });
      expect(result.valid).toBe(true);
    });

    it('accepts a message without expirationTime', () => {
      const rest = { ...VALID_FIELDS, expirationTime: undefined };
      const result = validateMessage(rest);
      expect(result.valid).toBe(true);
    });
  });

  describe('statement validation', () => {
    it('fails when statement contains a newline or carriage return character', () => {
      for (const statement of ['Line 1\nLine 2', 'Line 1\rLine 2', 'Line 1\r\nLine 2']) {
        const result = validateMessage({ ...VALID_FIELDS, statement });
        expect(result.valid, statement).toBe(false);
        expect(result.errors.some((e) => e.includes('statement'))).toBe(true);
      }
    });
  });

  describe('requestId and resources line-break validation', () => {
    it('fails when requestId contains carriage return or newline', () => {
      for (const requestId of ['req\r1', 'req\n1']) {
        const result = validateMessage({ ...VALID_FIELDS, requestId });
        expect(result.valid, requestId).toBe(false);
        expect(result.errors.some((e) => e.includes('requestId'))).toBe(true);
      }
    });

    it('fails when any resource contains carriage return or newline', () => {
      for (const resource of ['https://app.tuwa.io\revil', 'https://app.tuwa.io\nevil']) {
        const result = validateMessage({ ...VALID_FIELDS, resources: [resource] });
        expect(result.valid, resource).toBe(false);
        expect(result.errors.some((e) => e.includes('resources'))).toBe(true);
      }
    });
  });

  describe('collects multiple errors simultaneously', () => {
    it('returns all errors when multiple fields are invalid', () => {
      const result = validateMessage({
        ...VALID_FIELDS,
        domain: '',
        nonce: 'short',
        uri: 'ftp://invalid',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThanOrEqual(3);
    });
  });
});

describe('generateNonce()', () => {
  it('returns a 32-character string', () => {
    const nonce = generateNonce();
    expect(nonce).toHaveLength(32);
  });

  it('returns a hexadecimal string', () => {
    const nonce = generateNonce();
    expect(/^[0-9a-f]+$/.test(nonce)).toBe(true);
  });

  it('produces unique values on each call', () => {
    const nonces = new Set(Array.from({ length: 20 }, () => generateNonce()));
    expect(nonces.size).toBe(20);
  });

  it('is valid as a message nonce (length >= 8)', () => {
    const nonce = generateNonce();
    // The nonce generated should pass our own nonce validator
    const result = validateMessage({
      ...VALID_FIELDS,
      nonce,
      expirationTime: undefined,
    });
    expect(result.valid).toBe(true);
  });

  describe('policy enforcement', () => {
    it('validates expectedDomain string and array', () => {
      const valid = validateMessage(VALID_FIELDS, {
        policy: { expectedDomain: 'app.tuwa.io' },
      });
      expect(valid.valid).toBe(true);

      const invalid = validateMessage(VALID_FIELDS, {
        policy: { expectedDomain: 'other.domain.com' },
      });
      expect(invalid.valid).toBe(false);
      expect(invalid.errors.some((e) => e.includes('Domain mismatch'))).toBe(true);

      const validArray = validateMessage(VALID_FIELDS, {
        policy: { expectedDomain: ['auth.tuwa.io', 'app.tuwa.io'] },
      });
      expect(validArray.valid).toBe(true);
    });

    it('validates expectedUri', () => {
      const valid = validateMessage(VALID_FIELDS, {
        policy: { expectedUri: 'https://app.tuwa.io' },
      });
      expect(valid.valid).toBe(true);

      const invalid = validateMessage(VALID_FIELDS, {
        policy: { expectedUri: 'https://other.tuwa.io' },
      });
      expect(invalid.valid).toBe(false);
      expect(invalid.errors.some((e) => e.includes('URI mismatch'))).toBe(true);
    });

    it('validates allowedChainIds', () => {
      const valid = validateMessage(VALID_FIELDS, {
        policy: { allowedChainIds: ['eip155:1', 'solana:mainnet'] },
      });
      expect(valid.valid).toBe(true);

      const invalid = validateMessage(VALID_FIELDS, {
        policy: { allowedChainIds: ['eip155:137', 'solana:mainnet'] },
      });
      expect(invalid.valid).toBe(false);
      expect(invalid.errors.some((e) => e.includes('Chain ID "eip155:1" is not allowed'))).toBe(true);
    });

    it('matches allowedChainIds exactly, not by chain reference', () => {
      const bareReference = validateMessage(VALID_FIELDS, { policy: { allowedChainIds: ['1'] } });
      expect(bareReference.valid).toBe(false);

      const otherNamespace = validateMessage(VALID_FIELDS, { policy: { allowedChainIds: ['solana:1'] } });
      expect(otherNamespace.valid).toBe(false);
      expect(otherNamespace.errors.some((e) => e.includes('Chain ID "eip155:1" is not allowed'))).toBe(true);
    });

    it('treats a Solana cluster name and its genesis-hash chain ID as the same allowed chain', () => {
      const devnet = 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1';
      const solanaFields: SiwxMessageFields = {
        ...VALID_FIELDS,
        address: `${devnet}:4sGjMW1sUnHzSxGspuhpqLDx6wiyjNtZAMdL4VZHirAn`,
        chainId: devnet,
      };

      expect(validateMessage(solanaFields, { policy: { allowedChainIds: ['solana:devnet'] } }).valid).toBe(true);
      expect(
        validateMessage(
          {
            ...solanaFields,
            address: 'solana:devnet:4sGjMW1sUnHzSxGspuhpqLDx6wiyjNtZAMdL4VZHirAn',
            chainId: 'solana:devnet',
          },
          { policy: { allowedChainIds: [devnet] } },
        ).valid,
      ).toBe(true);
      expect(validateMessage(solanaFields, { policy: { allowedChainIds: ['solana:testnet'] } }).valid).toBe(false);
    });

    it('enforces requireExpirationTime', () => {
      const withoutExp = { ...VALID_FIELDS, expirationTime: undefined };
      const res = validateMessage(withoutExp, {
        policy: { requireExpirationTime: true },
      });
      expect(res.valid).toBe(false);
      expect(res.errors.some((e) => e.includes('expirationTime is required'))).toBe(true);
    });

    it('enforces maxIssuedAtAgeSeconds', () => {
      const staleFields = {
        ...VALID_FIELDS,
        issuedAt: new Date(Date.now() - 600 * 1000).toISOString(),
      };
      const res = validateMessage(staleFields, {
        policy: { maxIssuedAtAgeSeconds: 300, clockSkewSeconds: 0 },
      });
      expect(res.valid).toBe(false);
      expect(res.errors.some((e) => e.includes('older than the allowed max age'))).toBe(true);
    });

    it('enforces maxSessionLifetimeSeconds', () => {
      const longSessionFields = {
        ...VALID_FIELDS,
        issuedAt: '2026-08-06T08:00:00.000Z',
        expirationTime: '2026-08-06T09:00:00.000Z', // 3600 seconds
      };
      const res = validateMessage(longSessionFields, {
        policy: { maxSessionLifetimeSeconds: 1800 },
      });
      expect(res.valid).toBe(false);
      expect(res.errors.some((e) => e.includes('exceeds maximum allowed lifetime'))).toBe(true);
    });
  });

  describe('timing rules without a policy', () => {
    it('rejects a notBefore that has not been reached', () => {
      const result = validateMessage({ ...VALID_FIELDS, notBefore: '2099-01-01T00:00:00.000Z' });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('not valid before'))).toBe(true);
    });

    it('accepts a future notBefore when enforceNotBefore is false', () => {
      const result = validateMessage(
        { ...VALID_FIELDS, notBefore: '2099-01-01T00:00:00.000Z' },
        { policy: { enforceNotBefore: false } },
      );
      expect(result.valid).toBe(true);
    });

    it('rejects an issuedAt in the future beyond the default clock skew', () => {
      const result = validateMessage({ ...VALID_FIELDS, issuedAt: new Date(Date.now() + 5 * 60 * 1000).toISOString() });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('in the future'))).toBe(true);
    });
  });
});
