import { buildMessage } from '@tuwaio/siwx-core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { getSatelliteSiwxFields, isSessionMatchingConnection } from './satelliteHelpers';

const EVM_ACCOUNT = '0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B';
const SOLANA_ACCOUNT = '4sGjMW1sUnHzSxGspuhpqLDx6wiyjNtZAMdL4VZHirAn';
const OTHER_SOLANA_ACCOUNT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

describe('getSatelliteSiwxFields', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('signs in to the site, whatever page of it is open', () => {
    vi.stubGlobal('window', { location: new URL('https://app.example.com:8443/search?q=shoes#top') });

    const fields = getSatelliteSiwxFields({ address: EVM_ACCOUNT, chainId: 1 });
    expect(fields.domain).toBe('app.example.com:8443');
    expect(fields.uri).toBe('https://app.example.com:8443');
  });

  // EIP-4361 takes an EVM address with the letters of EIP-55 only, as wagmi gives it
  it.each([EVM_ACCOUNT, `eip155:8453:${EVM_ACCOUNT}`])('keeps the letters of the address: %s', (address) => {
    const fields = getSatelliteSiwxFields(
      { address, chainId: 8453, connector: {} },
      { domain: 'app.example.com', uri: 'https://app.example.com' },
    );
    const message = buildMessage({
      ...fields,
      version: '1',
      nonce: 'a4f3b2c1d0e5f678',
      issuedAt: '2026-08-06T08:00:00Z',
    });

    expect(message.split('\n')[1]).toBe(EVM_ACCOUNT);
  });

  it('should generate fields for EVM connection with default expirationTime', () => {
    const activeConnection = {
      address: EVM_ACCOUNT,
      chainId: 1,
      isConnected: true,
      connector: {},
    };

    const fields = getSatelliteSiwxFields(activeConnection, { domain: 'example.com' });
    expect(fields.address).toBe(`eip155:1:${EVM_ACCOUNT}`);
    expect(fields.chainId).toBe('eip155:1');
    expect(fields.domain).toBe('example.com');
    expect(fields.expirationTime).toBeDefined();
    expect(new Date(fields.expirationTime!).getTime()).toBeGreaterThan(Date.now());
  });

  it('should accept a wagmi-shaped connector and treat the connection as EVM', () => {
    // A typed connector without the optional fields of an inline literal, like the wagmi `Connector` of a
    // Satellite `EVMConnection`: it must type-check and its presence alone marks the connection as EVM
    const connector: { id: string; name: string; type: string } = {
      id: 'injected',
      name: 'Injected',
      type: 'injected',
    };
    const activeConnection = { address: EVM_ACCOUNT, chainId: '137', connector };

    const fields = getSatelliteSiwxFields(activeConnection);
    expect(fields.chainId).toBe('eip155:137');
    expect(fields.address).toBe(`eip155:137:${EVM_ACCOUNT}`);
  });

  it('should support custom expirationSeconds', () => {
    const activeConnection = {
      address: EVM_ACCOUNT,
      chainId: 1,
      isConnected: true,
    };

    const fields = getSatelliteSiwxFields(activeConnection, { expirationSeconds: 600 });
    const expiresAt = new Date(fields.expirationTime!).getTime();
    const expected = Date.now() + 600 * 1000;
    expect(Math.abs(expiresAt - expected)).toBeLessThan(5000);
  });

  it('should generate fields for Solana connection', () => {
    const activeConnection = {
      address: SOLANA_ACCOUNT,
      chainId: 'mainnet',
      isConnected: true,
      connectedAccount: {},
    };

    const fields = getSatelliteSiwxFields(activeConnection, { uri: 'https://test.com' });
    expect(fields.address).toBe(`solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp:${SOLANA_ACCOUNT}`);
    expect(fields.chainId).toBe('solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp');
    expect(fields.uri).toBe('https://test.com');
    expect(fields.expirationTime).toBeDefined();
  });

  it('should use the genesis-hash chain ID for a Solana connection given as a cluster or a Wallet Standard chain', () => {
    const devnet = 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1';

    expect(getSatelliteSiwxFields({ address: SOLANA_ACCOUNT, chainId: 'devnet' }).chainId).toBe(devnet);
    expect(getSatelliteSiwxFields({ address: SOLANA_ACCOUNT, chainId: 'solana:devnet' }).chainId).toBe(devnet);
    expect(getSatelliteSiwxFields({ address: SOLANA_ACCOUNT, chainId: devnet }).chainId).toBe(devnet);
  });

  it('should throw for an address that is not an account of the connection chain', () => {
    expect(() => getSatelliteSiwxFields({ address: '0x123abc', chainId: 1 })).toThrow('[SIWX-REACT]');
    expect(() => getSatelliteSiwxFields({ address: EVM_ACCOUNT, chainId: 'devnet' })).toThrow('[SIWX-REACT]');
  });

  it('should throw if missing address or chainId', () => {
    const badConnection = { isConnected: true };
    expect(() => getSatelliteSiwxFields(badConnection as any)).toThrow(
      '[SIWX-REACT] Connection missing address or chainId.',
    );
  });
});

describe('isSessionMatchingConnection', () => {
  const session = {
    domain: 'app.tuwa.io',
    issuedAt: new Date().toISOString(),
  };

  it('matches an EVM session to the same account on the same chain, ignoring case', () => {
    const evmSession = { ...session, address: `eip155:1:${EVM_ACCOUNT}`, chainId: 'eip155:1' };

    expect(isSessionMatchingConnection(evmSession, { address: EVM_ACCOUNT.toLowerCase(), chainId: 1 })).toBe(true);
    expect(isSessionMatchingConnection(evmSession, { address: EVM_ACCOUNT, chainId: 10 })).toBe(false);
  });

  it('matches a Solana session signed with a cluster name to the same cluster', () => {
    const oldSession = { ...session, address: `solana:devnet:${SOLANA_ACCOUNT}`, chainId: 'solana:devnet' };

    expect(isSessionMatchingConnection(oldSession, { address: SOLANA_ACCOUNT, chainId: 'devnet' })).toBe(true);
    expect(isSessionMatchingConnection(oldSession, { address: SOLANA_ACCOUNT, chainId: 'testnet' })).toBe(false);
  });

  it('matches a genesis-hash Solana session to its cluster', () => {
    const devnet = 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1';
    const newSession = { ...session, address: `${devnet}:${SOLANA_ACCOUNT}`, chainId: devnet };

    expect(isSessionMatchingConnection(newSession, { address: SOLANA_ACCOUNT, chainId: 'devnet' })).toBe(true);
    expect(isSessionMatchingConnection(newSession, { address: OTHER_SOLANA_ACCOUNT, chainId: 'devnet' })).toBe(false);
  });
});
