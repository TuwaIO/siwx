import { describe, expect, it } from 'vitest';

import { buildMessage } from './buildMessage';
import { SiwxParseError } from './errors';
import { parseMessage } from './parseMessage';
import type { SiwxChainId, SiwxMessageFields } from './types';

/** The canonical "full" message string for round-trip testing. */
const FULL_FIELDS: SiwxMessageFields = {
  domain: 'app.tuwa.io',
  address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
  statement: 'Sign in to TUWA.',
  uri: 'https://app.tuwa.io',
  version: '1',
  chainId: 'eip155:1',
  nonce: 'abc12345',
  issuedAt: '2026-08-06T08:00:00.000Z',
  expirationTime: '2026-08-07T08:00:00.000Z',
  notBefore: '2026-08-06T07:00:00.000Z',
  requestId: 'req-abc-123',
  resources: ['https://app.tuwa.io/api', 'https://app.tuwa.io/dashboard'],
};

const MINIMAL_FIELDS: SiwxMessageFields = {
  domain: 'app.tuwa.io',
  address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
  uri: 'https://app.tuwa.io',
  version: '1',
  chainId: 'eip155:1',
  nonce: 'abc12345',
  issuedAt: '2026-08-06T08:00:00.000Z',
};

const SOLANA_ACCOUNT = {
  address: 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1:4sGjMW1sRLRbt4zvMKXQc9oFKhfffJyEBscCNVS1NTLG',
  chainId: 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1',
} as const;

const FAMILIES: [string, SiwxMessageFields, SiwxMessageFields][] = [
  ['EVM', FULL_FIELDS, MINIMAL_FIELDS],
  ['Solana', { ...FULL_FIELDS, ...SOLANA_ACCOUNT }, { ...MINIMAL_FIELDS, ...SOLANA_ACCOUNT }],
];

describe('parseMessage()', () => {
  describe.each(FAMILIES)('of an %s account', (name, full, minimal) => {
    it('reads back every field buildMessage() wrote', () => {
      expect(parseMessage(buildMessage(full))).toEqual(full);
    });

    it('leaves out what the message does not have', () => {
      const { statement, ...parsed } = parseMessage(buildMessage(minimal));

      expect(parsed).toEqual(minimal);
      expect(parsed.resources).toBeUndefined();
      // The one a Solana message has from the package is part of what was signed
      expect(statement).toBe(name === 'EVM' ? undefined : 'Sign in to prove that you own this account.');
    });

    it('reads what it has read and written again as the same', () => {
      const parsed = parseMessage(buildMessage(minimal));
      expect(parseMessage(buildMessage(parsed))).toEqual(parsed);
    });

    it('preserves statements that match labeled field syntax', () => {
      for (const statement of ['Note: Please sign in', 'Action: Confirm ownership', 'URI: Confirm sign-in']) {
        expect(parseMessage(buildMessage({ ...minimal, statement }))).toEqual({ ...minimal, statement });
      }
    });
  });

  it.each<[string, SiwxChainId]>([
    ['solana:mainnet', 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'],
    ['solana:devnet', 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1'],
    ['solana:testnet', 'solana:4uhcVJyU9pJkvQyS88uRDiswHXSCkY3z'],
    ['solana:localnet', 'solana:localnet'],
    ['solana:7Yc4bXkq2ExampleGenesisHash11111', 'solana:7Yc4bXkq2ExampleGenesisHash11111'],
  ])('gives a Solana cluster its chain ID: %s', (written, chainId) => {
    const account = SOLANA_ACCOUNT.address.split(':').at(-1);
    const message = buildMessage({
      ...MINIMAL_FIELDS,
      chainId: written as SiwxChainId,
      address: `${written}:${account}`,
    });

    expect(parseMessage(message)).toMatchObject({ chainId, address: `${chainId}:${account}` });
  });

  it('keeps a resource that names a chain too when it is one of the app', () => {
    const resources = ['solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp', 'https://app.tuwa.io/api'];
    const message = buildMessage({ ...MINIMAL_FIELDS, ...SOLANA_ACCOUNT, resources });

    expect(parseMessage(message)).toMatchObject({ chainId: SOLANA_ACCOUNT.chainId, resources });
  });

  it('takes the chain of the line `Chain ID` where a text has one, and leaves the resources to the app', () => {
    const resources = ['solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'];
    const written = buildMessage({ ...MINIMAL_FIELDS, ...SOLANA_ACCOUNT, resources });
    const message = written
      .replace('Nonce: ', 'Chain ID: devnet\nNonce: ')
      .replace(`- ${SOLANA_ACCOUNT.chainId}\n`, '');
    expect(message).toMatch(/\nChain ID: devnet\n[^]*\nResources:\n- solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp$/);

    expect(parseMessage(message)).toMatchObject({ chainId: SOLANA_ACCOUNT.chainId, resources });
  });

  // Its sign-in feature, `solana:signIn`, has the wallet write the text, with the chain on the line of the standard and as
  // the app named it
  it.each(['devnet', 'solana:devnet'])('reads the text a Solana wallet writes itself, with the chain %s', (chain) => {
    const text = `app.tuwa.io wants you to sign in with your Solana account:
4sGjMW1sRLRbt4zvMKXQc9oFKhfffJyEBscCNVS1NTLG

Sign in to TUWA.

URI: https://app.tuwa.io
Version: 1
Chain ID: ${chain}
Nonce: abc12345
Issued At: 2026-08-06T08:00:00.000Z`;

    expect(parseMessage(text)).toEqual({ ...MINIMAL_FIELDS, ...SOLANA_ACCOUNT, statement: 'Sign in to TUWA.' });
  });

  describe('a message of SIWX 0.x', () => {
    const OLD = `app.tuwa.io wants you to sign in with your blockchain account:
eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B

Sign in to TUWA.

URI: https://app.tuwa.io
Version: 1
Chain ID: eip155:1
Nonce: abc12345
Issued At: 2026-08-06T08:00:00.000Z`;

    it('is refused, and the error says to update the client and the server together', () => {
      expect(() => parseMessage(OLD)).toThrow(SiwxParseError);
      expect(() => parseMessage(OLD)).toThrow(/SIWX 0\.x.*client.*server.*together/);
    });
  });

  describe('error handling', () => {
    it('throws SiwxParseError for an empty string', () => {
      expect(() => parseMessage('')).toThrowError(SiwxParseError);
    });

    it.each([
      'Invalid header',
      'app.tuwa.io wants you to sign in with your Bitcoin account:',
      'app.tuwa.io wants you to sign in with your ethereum account:',
      'https://app.tuwa.io wants you to sign in with your Ethereum account:',
    ])('throws SiwxParseError when the header line is invalid: %s', (header) => {
      const raw = [header, ...buildMessage(MINIMAL_FIELDS).split('\n').slice(1)].join('\n');
      expect(() => parseMessage(raw)).toThrowError(/header/);
    });

    it('throws SiwxParseError when URI field is missing', () => {
      // Build a valid message then remove the URI line
      const raw = buildMessage(MINIMAL_FIELDS).replace('URI: https://app.tuwa.io\n', '');
      expect(() => parseMessage(raw)).toThrowError(SiwxParseError);
    });

    it('throws SiwxParseError when Nonce field is missing', () => {
      const raw = buildMessage(MINIMAL_FIELDS).replace(/Nonce: .*\n/, '');
      expect(() => parseMessage(raw)).toThrowError(SiwxParseError);
    });

    it('throws SiwxParseError when the message is too short', () => {
      expect(() => parseMessage('too\nshort')).toThrowError(SiwxParseError);
    });

    it('throws SiwxParseError when address line is missing', () => {
      // Simulate a message that starts with the header but has no address
      const bad = 'app.tuwa.io wants you to sign in with your Ethereum account:\n';
      expect(() => parseMessage(bad)).toThrowError(SiwxParseError);
    });

    it('throws SiwxParseError on duplicate labeled fields', () => {
      const raw = `${buildMessage(MINIMAL_FIELDS)}\nNonce: secondnonce2`;
      expect(() => parseMessage(raw)).toThrowError(SiwxParseError);
    });

    // The order of the fields does not catch these: a second value right after the first one is in its place
    it.each(['URI: https://attacker.example.com', 'Chain ID: 8453', 'Nonce: secondnonce2'])(
      'throws SiwxParseError on a field given twice in a row: %s',
      (second) => {
        const key = second.slice(0, second.indexOf(':'));
        const raw = buildMessage(MINIMAL_FIELDS).replace(new RegExp(`^${key}: .*$`, 'm'), `$&\n${second}`);
        expect(raw).toContain(`\n${second}\n`);
        expect(() => parseMessage(raw)).toThrowError(`Duplicate field in CAIP-122 message: "${key}"`);
      },
    );

    it('throws SiwxParseError when labeled fields appear after Resources:', () => {
      const raw = [buildMessage(FULL_FIELDS), 'URI: https://attacker.example.com', 'Nonce: secondnonce2'].join('\n');
      expect(() => parseMessage(raw)).toThrowError(SiwxParseError);
    });

    it('throws SiwxParseError on duplicate Resources: sections', () => {
      const raw = `${buildMessage(FULL_FIELDS)}\nResources:\n- https://app.tuwa.io/extra`;
      expect(() => parseMessage(raw)).toThrowError(SiwxParseError);
    });

    it('throws SiwxParseError on unrecognized lines in the body', () => {
      const raw = `${buildMessage(MINIMAL_FIELDS)}\nunrecognized trailing line`;
      expect(() => parseMessage(raw)).toThrowError(SiwxParseError);
    });

    it('throws SiwxParseError on unknown labeled fields', () => {
      const raw = `${buildMessage(MINIMAL_FIELDS)}\nCustom Field: injected`;
      expect(() => parseMessage(raw)).toThrowError(SiwxParseError);
    });

    it('throws SiwxParseError when fields are out of canonical CAIP-122 order', () => {
      const raw = buildMessage(MINIMAL_FIELDS).replace(/(URI: .*\nVersion: .*\nChain ID: .*\n)(Nonce: .*\n)/, '$2$1');
      expect(raw).toContain('\nNonce: abc12345\nURI: ');
      expect(() => parseMessage(raw)).toThrowError(/Out-of-order/);
    });
  });

  // A text reads as one set of fields, and those fields are written as that text only
  describe('a message that is not written as buildMessage() writes it', () => {
    const change = (from: string | RegExp, to: string) => (message: string) => {
      const changed = message.replace(from, to);
      expect(changed).not.toBe(message);
      return changed;
    };

    describe.each(FAMILIES)('of an %s account', (_, full) => {
      it.each<[string, (message: string) => string]>([
        ['a line break at its end', (message) => `${message}\n`],
        ['line breaks of Windows', (message) => message.replaceAll('\n', '\r\n')],
        ['a space after the address', change(/\n\n/, ' \n\n')],
        ['a space before the address', change('account:\n', 'account:\n ')],
        ['an empty line more before the statement', change('\n\nSign in', '\n\n\nSign in')],
        ['an empty line more after the statement', change('TUWA.\n\n', 'TUWA.\n\n\n')],
        ['no empty line after the statement', change('TUWA.\n\n', 'TUWA.\n')],
        ['a statement of two lines', change('Sign in to TUWA.', 'Sign in\nto TUWA.')],
        ['a carriage return in the statement', change('Sign in to TUWA.', 'Sign in\rto TUWA.')],
        ['a name in other letters', change('Nonce: ', 'nonce: ')],
        ['a list of resources with nothing in it', change(/Resources:[^]*$/, 'Resources:')],
      ])('is refused with %s', (__, forge) => {
        expect(() => parseMessage(forge(buildMessage(full)))).toThrow(SiwxParseError);
      });
    });

    it.each<[string, (message: string) => string]>([
      ['the account as a CAIP-10 ID', change('\n0x', '\neip155:1:0x')],
      ['the chain as a CAIP-2 ID', change('Chain ID: 1', 'Chain ID: eip155:1')],
      ['a chain with a zero before it', change('Chain ID: 1', 'Chain ID: 01')],
      ['the chain zero', change('Chain ID: 1', 'Chain ID: 0')],
      ['a chain past the safe integers', change('Chain ID: 1', 'Chain ID: 9007199254740993')],
      ['a Solana address', change(/\n0x\w+/, '\n4sGjMW1sRLRbt4zvMKXQc9oFKhfffJyEBscCNVS1NTLG')],
      ['a Solana chain', change('Chain ID: 1', 'Chain ID: mainnet')],
      ['one empty line in place of a missing statement', change('\n\nSign in to TUWA.\n', '\n')],
      ['a letter outside ASCII in the statement', change('Sign in', 'Sіgn in')],
      ['a quote in the statement', change('TUWA.', '"TUWA"')],
      ['a space in the URI', change('app.tuwa.io\nVersion', 'app.tuwa.io/a b\nVersion')],
      ['a bracket in the query of the URI', change('app.tuwa.io\nVersion', 'app.tuwa.io/?a[]=1\nVersion')],
      ['a resource that is no URI', change('- https://app.tuwa.io/api', '- the api')],
      ['a slash in the request ID', change('req-abc-123', 'req/abc')],
      ['a port that is no number', change('app.tuwa.io wants', 'app.tuwa.io:x wants')],
      ['a short nonce', change('abc12345', 'abc1234')],
      ['two spaces after a name', change('Nonce: ', 'Nonce:  ')],
      ['another version', change('Version: 1', 'Version: 2')],
      ['a day that does not exist', change('Issued At: 2026-08-06', 'Issued At: 2026-02-30')],
    ])('of an EVM account is refused with %s', (_, forge) => {
      expect(() => parseMessage(forge(buildMessage(FULL_FIELDS)))).toThrow(SiwxParseError);
    });

    const resource = `- ${SOLANA_ACCOUNT.chainId}\n`;
    const chainLine = (chain: string) => change('\nNonce: ', `\nChain ID: ${chain}\nNonce: `);
    it.each<[string, (message: string) => string]>([
      ['the account as a CAIP-10 ID', change('account:\n', `account:\n${SOLANA_ACCOUNT.chainId}:`)],
      ['no chain', change(resource, '')],
      ['the chain after another resource', change(/(- solana:.*\n)(- .*\n)/, '$2$1')],
      ['the name of the cluster as the resource', change(resource, '- solana:devnet\n')],
      ['an EVM chain as the resource', change(resource, '- eip155:1\n')],
      ['the chain ID of a cluster on the line of the chain', chainLine(SOLANA_ACCOUNT.chainId)],
      ['another name of a cluster', chainLine('mainnet-beta')],
      ['a chain of no cluster', chainLine('1')],
      ['an EVM chain', chainLine('eip155:1')],
      ['a chain of another family', chainLine('cosmos:cosmoshub-4')],
      ['an EVM address', change(/\n4sGj\w+/, '\n0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B')],
      ['a letter outside ASCII in the statement', change('Sign in', 'Sіgn in')],
      ['no statement', change('\n\nSign in to TUWA.\n', '\n')],
    ])('of a Solana account is refused with %s', (_, forge) => {
      expect(() => parseMessage(forge(buildMessage({ ...FULL_FIELDS, ...SOLANA_ACCOUNT })))).toThrow(SiwxParseError);
    });

    it('says that a Solana message without a chain names none', () => {
      const message = buildMessage({ ...MINIMAL_FIELDS, ...SOLANA_ACCOUNT });
      expect(() => parseMessage(message.replace(/\nResources:[^]*$/, ''))).toThrow(/names no chain/);
    });

    it('says the same of an EVM message, whose resources are not looked at for one', () => {
      const message = buildMessage({ ...FULL_FIELDS, resources: ['eip155:1'] });
      expect(() => parseMessage(message.replace('Chain ID: 1\n', ''))).toThrow(/names no chain/);
    });

    it('names the field and the character', () => {
      const forged = buildMessage(FULL_FIELDS).replace('TUWA.', '"TUWA"');
      expect(() => parseMessage(forged)).toThrow('statement holds "\\""');
    });
  });

  describe('domain of the header', () => {
    it.each(['localhost:3000', '127.0.0.1:8080', '[::1]:3000', 'app.tuwa.io', 'xn--e1afmkfd.xn--p1ai'])(
      'accepts the RFC 3986 authority %s',
      (domain) => {
        expect(parseMessage(buildMessage({ ...MINIMAL_FIELDS, domain })).domain).toBe(domain);
      },
    );

    it.each([
      ['a binary prefix, such as a Solana off-chain message envelope', '\uFFFDsolana offchain\u0001\u0001app.tuwa.io'],
      ['a space', 'app tuwa.io'],
      ['a control character', 'app.tuwa.io\u0000'],
    ])('rejects a domain with %s', (_, domain) => {
      const message = buildMessage({ ...MINIMAL_FIELDS, ...SOLANA_ACCOUNT }).replace(
        'app.tuwa.io wants',
        `${domain} wants`,
      );

      expect(() => parseMessage(message)).toThrow(SiwxParseError);
    });
  });
});
