import { buildMessage, parseMessage, type SiwxMessageFields } from '@tuwaio/siwx-core';
import { type Address, getAddress, type Hex, type PublicClient } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { createSiweMessage, parseSiweMessage, type SiweMessage, validateSiweMessage } from 'viem/siwe';
import { describe, expect, it, vi } from 'vitest';

import { verifyEip191, verifyEip1271, verifyEvmSignature } from './verify';

const ADDRESS: Address = '0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B';

const MINIMAL: SiweMessage = {
  domain: 'app.example.com',
  address: ADDRESS,
  uri: 'https://app.example.com',
  version: '1',
  chainId: 1,
  nonce: 'a4f3b2c1d0e5f678',
  issuedAt: new Date('2026-08-06T08:00:00.000Z'),
};

const MESSAGES: [string, SiweMessage][] = [
  ['no statement', MINIMAL],
  ['a statement', { ...MINIMAL, statement: 'Sign in to the app.' }],
  ['every sign a statement may hold', { ...MINIMAL, statement: "-._~:/?#[]@!$&'()*+,;= 0-9 A-Z a-z" }],
  ['localhost with a port', { ...MINIMAL, domain: 'localhost:3000', uri: 'http://localhost:3000' }],
  ['an IPv4 address', { ...MINIMAL, domain: '127.0.0.1:8080', uri: 'http://127.0.0.1:8080/' }],
  ['an IPv6 address', { ...MINIMAL, domain: '[::1]:3000', uri: 'http://[::1]:3000/login' }],
  [
    'a path, a query and an anchor in the URI',
    { ...MINIMAL, uri: 'https://app.example.com/a/%D1%96?next=/x&y=1#part/2' },
  ],
  ['another chain', { ...MINIMAL, chainId: 8453 }],
  ['a chain with a long number', { ...MINIMAL, chainId: 11297108109 }],
  [
    'resources',
    {
      ...MINIMAL,
      resources: [
        'ipfs://bafybeiemxf5abjwjbikoz4mc3a3dla6ual3jsgpdr4cjr3oz3evfyavhwq/',
        'https://example.com/my-web2-claim.json',
        'urn:example:invoice:1',
      ],
    },
  ],
  [
    'every optional field',
    {
      ...MINIMAL,
      statement: 'Sign in to the app: https://app.example.com/terms',
      expirationTime: new Date('2026-08-06T09:00:00.000Z'),
      notBefore: new Date('2026-08-06T07:00:00.000Z'),
      requestId: "a1-._~!$&'()*+,;=:@%20",
      resources: ['https://app.example.com/terms'],
    },
  ],
];

/** The fields of SIWX for a message of `viem`. */
const fieldsOf = ({ address, chainId, issuedAt, expirationTime, notBefore, ...message }: SiweMessage) =>
  ({
    ...message,
    address: `eip155:${chainId}:${address}`,
    chainId: `eip155:${chainId}`,
    issuedAt: issuedAt!.toISOString(),
    ...(expirationTime && { expirationTime: expirationTime.toISOString() }),
    ...(notBefore && { notBefore: notBefore.toISOString() }),
  }) satisfies Partial<SiwxMessageFields> as SiwxMessageFields;

// Both write and read the text of one standard
describe('the message of an EVM account and Sign-In with Ethereum of viem', () => {
  it.each(MESSAGES)('is the same text with %s', (_, message) => {
    expect(buildMessage(fieldsOf(message))).toBe(createSiweMessage(message));
  });

  it.each(MESSAGES)('is read here as viem writes it, with %s', (_, message) => {
    expect(parseMessage(createSiweMessage(message))).toEqual(fieldsOf(message));
  });

  it.each(MESSAGES)('is read and accepted by viem as it is written here, with %s', (_, message) => {
    const parsed = parseSiweMessage(buildMessage(fieldsOf(message)));

    expect(parsed).toEqual(message);
    expect(
      validateSiweMessage({
        message: parsed,
        address: message.address,
        chainId: message.chainId,
        domain: message.domain,
        nonce: message.nonce,
        time: new Date('2026-08-06T08:00:30.000Z'),
      }),
    ).toBe(true);
  });
});

describe('the letters of an EVM address', () => {
  const account = privateKeyToAccount(generatePrivateKey());
  const messageOf = (address: string) =>
    buildMessage(fieldsOf({ ...MINIMAL, address: address as Address, issuedAt: new Date() }));
  const contract = getAddress('0xd8da6bf26964af9d7eed9e03e53415d37aa96045');
  const clientThatSaysYes = () => {
    const request = vi.fn(async () => '0x01' as Hex);
    return { client: { chain: { id: 1 }, request, call: request } as unknown as PublicClient, request };
  };

  it('are those of EIP-55 in a sign-in of a key', async () => {
    const message = messageOf(account.address);
    const result = await verifyEip191(message, await account.signMessage({ message }));

    expect(result).toMatchObject({ success: true, data: { address: `eip155:1:${account.address}` } });
  });

  it('in lower case are refused, with the address to write', async () => {
    const message = messageOf(account.address.toLowerCase());
    const signature = await account.signMessage({ message });

    for (const verify of [verifyEip191, verifyEvmSignature]) {
      const result = await verify(message, signature);
      expect(result.success).toBe(false);
      expect(result.error).toContain('EIP-55');
      expect(result.error).toContain(account.address);
    }
  });

  it('in lower case are refused of a contract wallet too, before the network is asked', async () => {
    const { client, request } = clientThatSaysYes();
    const signature = `0x${'ab'.repeat(65)}` as Hex;

    const refused = await verifyEip1271(messageOf(contract.toLowerCase()), signature, { publicClient: client });
    expect(refused.success).toBe(false);
    expect(refused.error).toContain('EIP-55');
    expect(request).not.toHaveBeenCalled();

    const accepted = await verifyEip1271(messageOf(contract), signature, { publicClient: client });
    expect(accepted.success).toBe(true);
  });
});
