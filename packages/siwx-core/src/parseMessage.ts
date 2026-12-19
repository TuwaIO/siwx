/**
 * @file CAIP-122 message parser.
 * Converts a raw CAIP-122 compliant message string back into structured fields.
 */

import { SiwxParseError } from './errors';
import type { ParsedSiwxMessage, SiwxChainId } from './types';
import { AUTHORITY_REGEX } from './validateMessage';

/**
 * Regex to parse the CAIP-122 header line: `{domain} wants you to sign in with your blockchain account:`. The domain
 * must be an RFC 3986 authority, so bytes that are not a sign-in message (for example a Solana off-chain message
 * envelope decoded as text) are rejected instead of becoming part of the domain.
 */
const HEADER_REGEX = new RegExp(
  `^(?<domain>${AUTHORITY_REGEX.source.slice(1, -1)}) wants you to sign in with your blockchain account:$`,
);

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
 * Parses a CAIP-122 message string (as produced by {@link buildMessage}) back into its fields.
 *
 * Pure function. It checks the message structure and the presence of the required fields (`URI`, `Version`,
 * `Chain ID`, `Nonce`, `Issued At`) but not their format or timing; use {@link validateMessage} for that.
 *
 * @param message - The raw message string that was signed.
 * @returns The fields found in the message. `version` and `chainId` are taken as written, without validation.
 * @throws {@link SiwxParseError} If the header or the blank separator lines are malformed, or a required field is
 * missing.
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
  const headerMatch = lines[0]?.match(HEADER_REGEX);
  if (!headerMatch?.groups?.['domain']) {
    throw new SiwxParseError(
      `Invalid CAIP-122 header line. Expected: "{domain} wants you to sign in with your blockchain account:"`,
    );
  }
  const domain = headerMatch.groups['domain'];

  // Line 1: address (CAIP-10)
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

  if (candidateLine && !isKnownFieldWithoutSeparator) {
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
  const requiredFields = ['URI', 'Version', 'Chain ID', 'Nonce', 'Issued At'] as const;
  for (const field of requiredFields) {
    if (!fields[field]) {
      throw new SiwxParseError(`Missing required field in CAIP-122 message: "${field}"`);
    }
  }

  return {
    domain,
    address,
    statement,
    uri: fields['URI']!,
    version: fields['Version'] as '1',
    chainId: fields['Chain ID'] as SiwxChainId,
    nonce: fields['Nonce']!,
    issuedAt: fields['Issued At']!,
    expirationTime: fields['Expiration Time'],
    notBefore: fields['Not Before'],
    requestId: fields['Request ID'],
    resources: resources.length > 0 ? resources : undefined,
  };
}
