import { buildMessage, type SiwxChainId, type SiwxMessageFields } from '@tuwaio/siwx-core';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { beforeAll, describe, expect, it } from 'vitest';

import { createSiwxApiHandler, createStatelessDemoSiwxHandler } from './next';
import { MemorySiwxNonceStore, MemorySiwxSessionStore } from './server';

const SITE = 'https://app.example.com';
const SOLANA_DEVNET = 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1';

const profiles = [
  [
    'createSiwxApiHandler',
    () =>
      createSiwxApiHandler({
        sessionStore: new MemorySiwxSessionStore(),
        nonceStore: new MemorySiwxNonceStore(),
        policy: { expectedDomain: 'app.example.com' },
      }),
  ],
  [
    'createStatelessDemoSiwxHandler',
    () =>
      createStatelessDemoSiwxHandler({
        signingSecret: '0123456789abcdef0123456789abcdef',
        policy: { expectedDomain: 'app.example.com' },
      }),
  ],
] as const;

interface Wallet {
  address: string;
  chainId: SiwxChainId;
  sign: (message: string) => Promise<string>;
}

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const toBase58 = (bytes: ArrayBuffer) => {
  const view = new Uint8Array(bytes);
  let value = BigInt(`0x${Buffer.from(view).toString('hex')}`);
  let text = '';
  for (; value > 0n; value /= 58n) text = BASE58[Number(value % 58n)] + text;
  return '1'.repeat(view.findIndex((byte) => byte !== 0)) + text;
};

const wallets: Record<'evm' | 'solana', Wallet> = {} as never;
beforeAll(async () => {
  const evm = privateKeyToAccount(generatePrivateKey());
  wallets.evm = { address: evm.address, chainId: 'eip155:8453', sign: (message) => evm.signMessage({ message }) };
  const { subtle } = globalThis.crypto;
  const keys = (await subtle.generateKey('Ed25519', true, ['sign', 'verify'])) as CryptoKeyPair;
  wallets.solana = {
    address: toBase58(await subtle.exportKey('raw', keys.publicKey)),
    chainId: SOLANA_DEVNET,
    sign: async (message) => toBase58(await subtle.sign('Ed25519', keys.privateKey, new TextEncoder().encode(message))),
  };
});

type Change = (message: string) => string;
const change =
  (from: string | RegExp, to: string): Change =>
  (message) => {
    const changed = message.replace(from, to);
    expect(changed).not.toBe(message);
    return changed;
  };

/** The first lines and the chain of a message of SIWX 0.x. */
const asBefore = ({ address, chainId }: Wallet): Change => {
  return (message) =>
    message
      .replace(/(Ethereum|Solana) account:\n.*/, `blockchain account:\n${chainId}:${address}`)
      .replace(/Chain ID: .*/, `Chain ID: ${chainId}`);
};

// The wallet signs each of these texts, so only the text itself can be the reason of a refusal
describe.each(profiles)('the text of a sign-in: %s', (_name, createHandler) => {
  const signIn = async (
    wallet: Wallet,
    forge: Change = (message) => message,
    fields: Partial<SiwxMessageFields> = {},
  ) => {
    const handler = createHandler();
    const { nonce } = (await (await handler.GET(new Request(`${SITE}/api/siwx/nonce`))).json()) as { nonce: string };
    const message = forge(
      buildMessage({
        domain: 'app.example.com',
        address: `${wallet.chainId}:${wallet.address}`,
        statement: 'Sign in to the app.',
        uri: SITE,
        version: '1',
        chainId: wallet.chainId,
        nonce,
        issuedAt: new Date().toISOString(),
        expirationTime: new Date(Date.now() + 600_000).toISOString(),
        ...fields,
      }),
    );
    const body = JSON.stringify({ message, signature: await wallet.sign(message) });
    const response = await handler.POST(new Request(`${SITE}/api/siwx/verify`, { method: 'POST', body }));
    const { error, address } = (await response.json()) as { error?: string; address?: string };
    return { status: response.status, error, address, cookie: response.headers.get('set-cookie') };
  };

  it.each(['evm', 'solana'] as const)('opens a session for the message of a wallet: %s', async (family) => {
    const { chainId, address } = wallets[family];
    for (const fields of [{}, { statement: undefined }]) {
      expect(await signIn(wallets[family], undefined, fields)).toMatchObject({
        status: 200,
        address: `${chainId}:${address}`,
      });
    }
  });

  it.each(['evm', 'solana'] as const)('tells how to go on from a message of SIWX 0.x: %s', async (family) => {
    const { status, error, cookie } = await signIn(wallets[family], asBefore(wallets[family]));
    expect(status).toBe(401);
    expect(cookie).toBeNull();
    expect(error).toMatch(/SIWX 0\.x.*together/);
  });

  it.each<[string, Change]>([
    ['an address in lower case', (message) => message.replace(wallets.evm.address, wallets.evm.address.toLowerCase())],
    ['a letter outside ASCII in the statement', change('Sign in', 'Sіgn in')],
    ['a quote in the statement', change('the app.', '"the app"')],
    ['a line more', change('\n\nURI: ', '\n\n\nURI: ')],
    ['a line less', change('\n\nURI: ', '\nURI: ')],
    ['a line at its end', (message) => `${message}\n`],
    ['a word before the first line', (message) => `Hello! ${message}`],
    ['a space in the URI', change(`URI: ${SITE}`, `URI: ${SITE}/a b`)],
    ['a request ID that is none', change(/(Expiration Time: .*)/, '$1\nRequest ID: a/b')],
    ['a resource that is no URI', (message) => `${message}\nResources:\n- none`],
  ])('opens no session of an EVM account for %s', async (_, forge) => {
    const { status, error, cookie } = await signIn(wallets.evm, forge);
    expect(status).toBe(401);
    expect(cookie).toBeNull();
    expect(error).toBeTruthy();
  });
});
