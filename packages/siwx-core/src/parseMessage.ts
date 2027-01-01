/**
 * @file CAIP-122 message parser.
 * Converts a raw CAIP-122 compliant message string back into structured fields.
 */

import { formatCaip10AccountId } from '@tuwaio/orbit-core';

import { formatMessage, lineErrors } from './buildMessage';
import { grammarErrors } from './eip4361';
import { SiwxParseError } from './errors';
import { MESSAGE_TEXTS } from './messageText';
import type { ParsedSiwxMessage, SiwxChainId } from './types';
import { AUTHORITY_REGEX } from './validateMessage';

/**
 * Regex to parse the CAIP-122 header line: `{domain} wants you to sign in with your {accountName} account:`. The domain
 * must be an RFC 3986 authority, so bytes that are not a sign-in message (for example a Solana off-chain message
 * envelope decoded as text) are rejected instead of becoming part of the domain.
 */
const HEADER_REGEX = new RegExp(
  `^(?<domain>${AUTHORITY_REGEX.source.slice(1, -1)}) wants you to sign in with your (?<accountName>\\w+) account:$`,
);

/** The name of an account in the messages of SIWX 0.x, whatever its chain. */
const ACCOUNT_NAME_BEFORE_1_0 = 'blockchain';

/** Regex to match labeled field lines like `URI: value` */
const FIELD_REGEX = /^(?<key>[A-Za-z ]+): (?<value>.+)$/;

/** Regex to match resource list items */
const RESOURCE_REGEX = /^- (?<resource>.+)$/;

/**
 * Canonical CAIP-122 / EIP-4361 field order. Enforcing strict field uniqueness,
 * known keys, and ordering prevents parser differentials between wallet UIs and
 * server-side verification.
 */
const ORDERED_FIELD_KEYS = [
  'URI',
  'Version',
  'Chain ID',
  'Nonce',
  'Issued At',
  'Expiration Time',
  'Not Before',
  'Request ID',
] as const;

const FIELD_ORDER = new Map<string, number>(ORDERED_FIELD_KEYS.map((key, index) => [key, index]));

/**
 * Parses a CAIP-122 message string back into its fields: the account as a CAIP-10 ID and the chain as a CAIP-2 ID, a
 * Solana cluster by its genesis hash.
 *
 * Pure function. It reads a message only as {@link buildMessage} writes it, to the letter, and so only as its standard
 * allows it: a server accepts what a wallet recognizes as a sign-in, and nothing else. The one difference it takes is
 * the chain of a Solana message on the line `Chain ID`, where a wallet puts it that writes the text itself
 * (`solana:signIn`). Whether a message may be accepted, by its time and your policy, is for {@link validateMessage}.
 *
 * @param message - The raw message string that was signed.
 * @returns The fields found in the message.
 * @throws {@link SiwxParseError} For any other text, the message of SIWX 0.x included: the packages of the client and of
 * the server are updated together.
 *
 * @example
 * ```ts
 * const parsed = parseMessage(rawMessageString);
 * console.log(parsed.address); // "eip155:1:0xAb5..."
 * ```
 */
export function parseMessage(message: string): ParsedSiwxMessage {
  const lines = message.split('\n');

  if (lines.length < 5) {
    throw new SiwxParseError('Message is too short to be a valid CAIP-122 message.');
  }

  // Line 0: domain header
  const { domain, accountName } = lines[0]?.match(HEADER_REGEX)?.groups ?? {};
  if (accountName === ACCOUNT_NAME_BEFORE_1_0) {
    throw new SiwxParseError(
      'This message was written by SIWX 0.x ("with your blockchain account"). Update the SIWX packages of the client and of the server together.',
    );
  }
  const text = Object.values(MESSAGE_TEXTS).find((family) => family.accountName === accountName);
  if (!domain || !text) {
    const names = Object.values(MESSAGE_TEXTS).map((family) => family.accountName);
    throw new SiwxParseError(
      `Invalid CAIP-122 header line. Expected: "{domain} wants you to sign in with your ${names.join(' | ')} account:"`,
    );
  }

  // Line 1: the plain address
  const address = lines[1];
  if (!address) {
    throw new SiwxParseError('Missing address on line 2.');
  }

  // Line 2: must be blank
  if (lines[2] !== '') {
    throw new SiwxParseError('Expected blank line after address (line 3).');
  }

  let lineIndex = 3;
  let statement: string | undefined;

  // A statement sits between blank line 2 and a trailing blank line before `URI:`.
  // Only skip the statement slot when line 3 is a known CAIP-122 field immediately
  // followed by another field line (not a blank separator), so statements like
  // "Note: Please sign in" are never discarded as field headers.
  const candidateLine = lines[lineIndex];
  const candidateField = candidateLine?.match(FIELD_REGEX);
  const isKnownFieldWithoutSeparator =
    candidateField?.groups?.['key'] !== undefined &&
    FIELD_ORDER.has(candidateField.groups['key']) &&
    lines[lineIndex + 1] !== '';

  if (!text.defaultStatement && candidateLine === '') {
    // The empty line in the place of a statement
    lineIndex++;
  } else if (candidateLine && !isKnownFieldWithoutSeparator) {
    statement = candidateLine;
    lineIndex++;
    // After statement, there should be a blank line
    if (lines[lineIndex] !== '') {
      throw new SiwxParseError('Expected blank line after statement.');
    }
    lineIndex++;
  }

  // Parse labeled fields
  const fields: Record<string, string> = {};
  const resources: string[] = [];
  let parsingResources = false;
  let lastFieldOrder = -1;

  while (lineIndex < lines.length) {
    const line = lines[lineIndex];
    if (line === undefined) {
      lineIndex++;
      continue;
    }

    if (parsingResources) {
      // Once the Resources section begins, CAIP-122 only permits "- <uri>" lines until EOF.
      const resourceMatch = line.match(RESOURCE_REGEX);
      if (!resourceMatch?.groups?.['resource']) {
        throw new SiwxParseError(`Invalid resource entry in CAIP-122 message: ${JSON.stringify(line)}`);
      }
      resources.push(resourceMatch.groups['resource']);
      lineIndex++;
      continue;
    }

    if (line === 'Resources:') {
      parsingResources = true;
      lineIndex++;
      continue;
    }

    const fieldMatch = line.match(FIELD_REGEX);
    if (!fieldMatch?.groups?.['key'] || !fieldMatch.groups['value']) {
      throw new SiwxParseError(`Unrecognized line in CAIP-122 message: ${JSON.stringify(line)}`);
    }

    const { key, value } = fieldMatch.groups;
    const order = FIELD_ORDER.get(key);
    if (order === undefined) {
      throw new SiwxParseError(`Unknown field in CAIP-122 message: "${key}"`);
    }
    if (Object.hasOwn(fields, key)) {
      throw new SiwxParseError(`Duplicate field in CAIP-122 message: "${key}"`);
    }
    if (order < lastFieldOrder) {
      throw new SiwxParseError(`Out-of-order field in CAIP-122 message: "${key}"`);
    }

    fields[key] = value;
    lastFieldOrder = order;
    lineIndex++;
  }

  // Validate required fields
  const requiredFields = ['URI', 'Version', 'Nonce', 'Issued At'] as const;
  for (const field of requiredFields) {
    if (!fields[field]) {
      throw new SiwxParseError(`Missing required field in CAIP-122 message: "${field}"`);
    }
  }

  const line = fields['Chain ID'];
  const chain = line === undefined ? { resource: resources[0] ?? '' } : { line };
  const chainId = text.readChain(chain);
  if (!chainId) {
    throw new SiwxParseError(
      line === undefined
        ? `The CAIP-122 message of the ${text.accountName} account names no chain.`
        : `Invalid chain of the ${text.accountName} account in CAIP-122 message: ${JSON.stringify(line)}`,
    );
  }
  // The resources of the app, without the one that is the chain
  const appResources = 'resource' in chain ? resources.slice(1) : resources;
  // formatCaip10AccountId leaves out the spaces around an address, and the line has none
  const accountId = formatCaip10AccountId(chainId, address);
  if (!accountId?.endsWith(`:${address}`)) {
    throw new SiwxParseError(
      `Invalid address of the ${text.accountName} account on line 2: ${JSON.stringify(address)}`,
    );
  }

  const parsed: ParsedSiwxMessage = {
    domain,
    address: accountId,
    statement,
    uri: fields['URI']!,
    version: fields['Version'] as '1',
    chainId: chainId as SiwxChainId,
    nonce: fields['Nonce']!,
    issuedAt: fields['Issued At']!,
    expirationTime: fields['Expiration Time'],
    notBefore: fields['Not Before'],
    requestId: fields['Request ID'],
    resources: appResources.length > 0 ? appResources : undefined,
  };
  const errors = [...lineErrors(parsed), ...grammarErrors(parsed, text.standard)];
  if (errors.length > 0) throw new SiwxParseError(errors.join(' '));
  // One set of fields has one message, and a text that says the same in another way is none
  if (formatMessage(parsed, text, { address, chain }) !== message) {
    throw new SiwxParseError('The message differs from the one buildMessage writes for the same fields.');
  }
  return parsed;
}
