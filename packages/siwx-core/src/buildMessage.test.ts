import { describe, expect, it } from 'vitest';

import { buildMessage } from './buildMessage';
import { SiwxValidationError } from './errors';
import type { SiwxChainId, SiwxMessageFields } from './types';

/** Minimal valid fields with all required properties. */
const MINIMAL_FIELDS: SiwxMessageFields = {
  domain: 'app.tuwa.io',
  address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
  uri: 'https://app.tuwa.io',
  version: '1',
  chainId: 'eip155:1',
  nonce: 'abc12345',
  issuedAt: '2026-08-06T08:00:00.000Z',
};

const SOLANA_ADDRESS = '4sGjMW1sRLRbt4zvMKXQc9oFKhfffJyEBscCNVS1NTLG';
const SOLANA_FIELDS: SiwxMessageFields = {
  ...MINIMAL_FIELDS,
  address: `solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp:${SOLANA_ADDRESS}`,
  chainId: 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
};

/** The errors of a message that cannot be built, one string for each field. */
const errorsOf = (fields: Partial<SiwxMessageFields>, base = MINIMAL_FIELDS): string[] => {
  try {
    buildMessage({ ...base, ...fields });
    return [];
  } catch (error) {
    if (error instanceof SiwxValidationError) return error.errors;
    throw error;
  }
};

describe('buildMessage() for an EVM account', () => {
  it('writes the example of EIP-4361 word for word', () => {
    const message = buildMessage({
      domain: 'example.com',
      address: 'eip155:1:0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
      statement: 'I accept the ExampleOrg Terms of Service: https://example.com/tos',
      uri: 'https://example.com/login',
      version: '1',
      chainId: 'eip155:1',
      nonce: '32891756',
      issuedAt: '2021-09-30T16:25:24Z',
      resources: [
        'ipfs://bafybeiemxf5abjwjbikoz4mc3a3dla6ual3jsgpdr4cjr3oz3evfyavhwq/',
        'https://example.com/my-web2-claim.json',
      ],
    });

    expect(message).toBe(`example.com wants you to sign in with your Ethereum account:
0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2

I accept the ExampleOrg Terms of Service: https://example.com/tos

URI: https://example.com/login
Version: 1
Chain ID: 1
Nonce: 32891756
Issued At: 2021-09-30T16:25:24Z
Resources:
- ipfs://bafybeiemxf5abjwjbikoz4mc3a3dla6ual3jsgpdr4cjr3oz3evfyavhwq/
- https://example.com/my-web2-claim.json`);
  });

  it('keeps the line of a missing statement empty', () => {
    expect(buildMessage(MINIMAL_FIELDS)).toBe(`app.tuwa.io wants you to sign in with your Ethereum account:
0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B


URI: https://app.tuwa.io
Version: 1
Chain ID: 1
Nonce: abc12345
Issued At: 2026-08-06T08:00:00.000Z`);
  });

  it('writes every optional field in its place', () => {
    const message = buildMessage({
      ...MINIMAL_FIELDS,
      address: 'eip155:8453:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
      chainId: 'eip155:8453',
      statement: 'Sign in to TUWA.',
      expirationTime: '2026-08-06T09:00:00.000Z',
      notBefore: '2026-08-06T07:00:00.000Z',
      requestId: 'req-xyz-999',
      resources: ['ipfs://bafybeiemxf5abjwjbikoz4mcb3a3dla6ual3jsgpdr4cjr3oz3evfyavhu/wiki/'],
    });

    expect(message).toBe(`app.tuwa.io wants you to sign in with your Ethereum account:
0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B

Sign in to TUWA.

URI: https://app.tuwa.io
Version: 1
Chain ID: 8453
Nonce: abc12345
Issued At: 2026-08-06T08:00:00.000Z
Expiration Time: 2026-08-06T09:00:00.000Z
Not Before: 2026-08-06T07:00:00.000Z
Request ID: req-xyz-999
Resources:
- ipfs://bafybeiemxf5abjwjbikoz4mcb3a3dla6ual3jsgpdr4cjr3oz3evfyavhu/wiki/`);
  });

  it('writes the address as it is given', () => {
    const address = 'eip155:1:0xab5801a7d398351b8be11c439e05c5b3259aec9b';
    expect(buildMessage({ ...MINIMAL_FIELDS, address })).toContain('\n0xab5801a7d398351b8be11c439e05c5b3259aec9b\n');
  });

  it('refuses a chain without a number, which EIP-4361 needs', () => {
    const address = 'eip155:base:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B';
    expect(errorsOf({ address, chainId: 'eip155:base' })).toEqual([expect.stringMatching(/^chainId .*eip155:base/)]);
  });

  // A wallet shows its sign-in window only for a text that keeps to the standard
  describe('the grammar of EIP-4361', () => {
    it.each<[keyof SiwxMessageFields, string, string]>([
      ['statement', 'Увійти до TUWA', '"У"'],
      ['statement', 'Sign in to "TUWA"', '"\\""'],
      ['statement', '100% yours', '"%"'],
      ['statement', 'Welcome 👋', '"👋"'],
      ['statement', 'Sign\u2028in', '"\u2028"'],
      ['uri', 'https://app.tuwa.io/a b', '" "'],
      ['uri', 'https://app.tuwa.io/?q=ї', '"ї"'],
      ['uri', 'https://app.tuwa.io/{id}', '"{"'],
      ['requestId', 'req/1', '"/"'],
      ['requestId', 'req 1', '" "'],
      ['domain', 'app.tuwa.io/login', '"/"'],
      ['domain', 'app tuwa.io', '" "'],
    ])('names the character that %s may not hold: %j', (field, value, character) => {
      expect(errorsOf({ [field]: value })).toEqual([
        expect.stringMatching(new RegExp(`^${field} holds ${character.replace(/[\\{]/g, '\\$&')}, `)),
      ]);
    });

    it('says that a statement is ASCII', () => {
      expect(errorsOf({ statement: '登录' })[0]).toContain('ASCII');
    });

    it.each<[keyof SiwxMessageFields, string]>([
      ['uri', 'app.tuwa.io/login'],
      ['uri', 'https://app.tuwa.io/%zz'],
      ['uri', 'https://app.tuwa.io/?a[]=1'],
      ['uri', 'https://[::zz]/'],
      ['uri', 'https://[1:2:3]/'],
      ['uri', '//app.tuwa.io'],
      ['requestId', '100%'],
      ['domain', 'app.tuwa.io:port'],
      ['domain', '[::1'],
      ['domain', '[1:2:3]:3000'],
      ['domain', 'user@'],
      ['nonce', 'abc1234'],
      ['nonce', 'abc-12345'],
      ['version', '2'],
      ['issuedAt', '2026-08-06'],
      ['issuedAt', '2026-02-30T08:00:00Z'],
      ['expirationTime', '2026-08-06T24:00:00Z'],
      ['notBefore', '2026-13-01T00:00:00Z'],
    ])('refuses what %s may not be: %j', (field, value) => {
      expect(errorsOf({ [field]: value })).toEqual([expect.stringMatching(new RegExp(`^${field} `))]);
    });

    it('names the resource that is no URI', () => {
      const resources = ['https://app.tuwa.io/terms', 'my resource', 'none'];
      expect(errorsOf({ resources })).toEqual([
        expect.stringMatching(/^resources\[1\] holds " ", /),
        expect.stringMatching(/^resources\[2\] /),
      ]);
    });

    it('names every field that does not keep to it at once', () => {
      expect(errorsOf({ statement: 'Привіт', requestId: 'a/b', resources: ['a b'] })).toHaveLength(3);
    });

    it.each<[keyof SiwxMessageFields, string]>([
      ['statement', "All it may hold: -._~:/?#[]@!$&'()*+,;= and 0-9"],
      ['uri', 'https://app.tuwa.io:8443/a/b;c=1,2/%D1%96?next=/x&y=1#part/2?'],
      ['uri', 'http://user:secret@127.0.0.1:3000'],
      ['uri', 'http://[::1]:3000/login'],
      ['uri', 'http://[::ffff:127.0.0.1]/'],
      ['uri', 'https://app.tuwa.io?'],
      ['requestId', "a1-._~!$&'()*+,;=:@%20"],
      ['domain', 'localhost:3000'],
      ['domain', '127.0.0.1:8080'],
      ['domain', '[::1]:3000'],
      ['domain', 'user@app.tuwa.io'],
      ['domain', 'my_app.localhost'],
      ['domain', 'xn--e1afmkfd.xn--p1ai'],
      ['issuedAt', '2028-02-29T23:59:59.123456Z'],
      ['issuedAt', '2026-08-06T08:00:00+05:30'],
    ])('takes what %s may be: %j', (field, value) => {
      expect(errorsOf({ [field]: value })).toEqual([]);
    });

    it.each([
      'ipfs://bafybeiemxf5abjwjbikoz4mc3a3dla6ual3jsgpdr4cjr3oz3evfyavhwq/',
      'urn:example:invoice:1',
      'did:web:a.io',
    ])('takes a resource of any scheme: %s', (resource) => {
      expect(errorsOf({ resources: [resource] })).toEqual([]);
    });
  });
});

describe('buildMessage() for a Solana account', () => {
  it('writes the address alone, and the chain as the first of the resources', () => {
    const message = buildMessage({
      ...SOLANA_FIELDS,
      statement: 'Sign in to TUWA.',
      expirationTime: '2026-08-06T09:00:00.000Z',
      requestId: 'req-xyz-999',
      resources: ['https://app.tuwa.io/terms'],
    });

    expect(message).toBe(`app.tuwa.io wants you to sign in with your Solana account:
4sGjMW1sRLRbt4zvMKXQc9oFKhfffJyEBscCNVS1NTLG

Sign in to TUWA.

URI: https://app.tuwa.io
Version: 1
Nonce: abc12345
Issued At: 2026-08-06T08:00:00.000Z
Expiration Time: 2026-08-06T09:00:00.000Z
Request ID: req-xyz-999
Resources:
- solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp
- https://app.tuwa.io/terms`);
  });

  // Phantom shows no request without a statement: "cannot be shown due to invalid formatting"
  it.each([undefined, ''])('writes a statement of its own where the app gives none (%j)', (statement) => {
    expect(buildMessage({ ...SOLANA_FIELDS, statement })).toContain(
      `\n${SOLANA_ADDRESS}\n\nSign in to prove that you own this account.\n\nURI: https://app.tuwa.io\n`,
    );
  });

  // Phantom compares the line with the network selected in it and shows no request when they differ, and an app cannot
  // ask a Solana wallet which one that is
  it.each<[SiwxChainId, string]>([
    ['solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp', 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'],
    ['solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1', 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1'],
    ['solana:devnet', 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1'],
    ['solana:4uhcVJyU9pJkvQyS88uRDiswHXSCkY3z', 'solana:4uhcVJyU9pJkvQyS88uRDiswHXSCkY3z'],
    // Clusters without a genesis hash of their own, or one nobody has a name for
    ['solana:localnet', 'solana:localnet'],
    ['solana:7Yc4bXkq2ExampleGenesisHash11111', 'solana:7Yc4bXkq2ExampleGenesisHash11111'],
  ])('has no line for the chain, and %s as the resource %s', (chainId, resource) => {
    const message = buildMessage({ ...SOLANA_FIELDS, chainId, address: `${chainId}:${SOLANA_ADDRESS}` });
    expect(message).not.toContain('Chain ID:');
    expect(message.endsWith(`\nResources:\n- ${resource}`)).toBe(true);
  });

  // The grammar is that of EIP-4361, and Phantom keeps to it: a letter of another alphabet or a quote in the statement,
  // and it shows no request
  it.each<[keyof SiwxMessageFields, string]>([
    ['statement', 'Увійти до TUWA'],
    ['statement', 'Sign in to "TUWA"'],
    ['uri', 'https://app.tuwa.io/a b'],
    ['requestId', 'req 1'],
    ['nonce', 'abc'],
    ['issuedAt', '2026-08-06'],
  ])('refuses what %s may not be: %j', (field, value) => {
    expect(errorsOf({ [field]: value }, SOLANA_FIELDS)).toEqual([expect.stringMatching(new RegExp(`^${field} `))]);
  });

  it('refuses a chain that is none of Solana', () => {
    expect(errorsOf({ chainId: 'mainnet-9' as SiwxChainId }, SOLANA_FIELDS)).toEqual([
      expect.stringMatching(/^chainId must have the form solana:.*mainnet-9/),
    ]);
  });

  it('names Sign-In with Solana, not the standard of Ethereum', () => {
    const [error] = errorsOf({ statement: '登录' }, SOLANA_FIELDS);
    expect(error).toContain('ASCII');
    expect(error).toContain('Sign-In with Solana');
    expect(error).not.toContain('EIP-4361');
  });
});

describe('buildMessage() for any account', () => {
  it('does not include Resources section for an EVM account when resources is empty array', () => {
    const result = buildMessage({ ...MINIMAL_FIELDS, resources: [] });
    expect(result).not.toContain('Resources:');
  });

  it('throws a SiwxValidationError when a required field is missing, instead of writing "undefined"', () => {
    const fields = { ...MINIMAL_FIELDS, version: undefined, issuedAt: undefined } as unknown as SiwxMessageFields;

    expect(() => buildMessage(fields)).toThrow(SiwxValidationError);
    expect(() => buildMessage(fields)).toThrow(/version.*issuedAt|issuedAt.*version/);
  });

  it('throws when a required field is an empty string', () => {
    expect(() => buildMessage({ ...MINIMAL_FIELDS, nonce: '' })).toThrow(/nonce/);
  });

  it.each([MINIMAL_FIELDS, SOLANA_FIELDS])('throws when a field would inject a line into the message', (fields) => {
    expect(() => buildMessage({ ...fields, statement: 'Hello\nNonce: attacker' })).toThrow(/statement/);
    expect(() => buildMessage({ ...fields, requestId: 'id\rURI: https://evil.example' })).toThrow(/requestId/);
    expect(() => buildMessage({ ...fields, resources: ['https://a.example', 'b\nNonce: x'] })).toThrow(/resources/);
  });

  it.each([
    ['a plain address', '0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B'],
    ['no address of its chain', 'eip155:1:0x1234'],
    ['a chain family SIWX does not know', 'cosmos:cosmoshub-4:cosmos1t2uflqwqe0fsj0shcfkrvpukewcw40yjj6hdc0'],
  ])('refuses %s', (_, address) => {
    expect(errorsOf({ address })).toEqual([expect.stringMatching(/^address /)]);
  });

  // The text names one chain, so nobody could read the other one from it
  it('refuses an account of another chain than the message', () => {
    const address = 'eip155:10:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B';
    expect(errorsOf({ address })).toEqual([expect.stringMatching(/^address .*eip155:10.*eip155:1/)]);
    expect(errorsOf({ chainId: SOLANA_FIELDS.chainId })).toEqual([expect.stringMatching(/^address /)]);
  });

  it('takes a Solana cluster under its name and under its genesis hash for one chain', () => {
    const address = `solana:devnet:${SOLANA_ADDRESS}`;
    expect(errorsOf({ address, chainId: 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1' })).toEqual([]);
  });
});
