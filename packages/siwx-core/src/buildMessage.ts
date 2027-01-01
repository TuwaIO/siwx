/**
 * @file CAIP-122 compliant message builder.
 * Generates the human-readable sign-in message string from structured fields.
 */

import { parseCaip10AccountId } from '@tuwaio/orbit-core';

import { grammarErrors } from './eip4361';
import { SiwxValidationError } from './errors';
import { MESSAGE_TEXTS, type MessageText, type WrittenChain } from './messageText';
import type { SiwxChainNamespace, SiwxMessageFields } from './types';
import { validateAccountChain } from './validateMessage';

const REQUIRED_FIELDS = ['domain', 'address', 'uri', 'version', 'chainId', 'nonce', 'issuedAt'] as const;
const SINGLE_LINE_FIELDS = [...REQUIRED_FIELDS, 'statement', 'expirationTime', 'notBefore', 'requestId'] as const;

/**
 * The fields no message can hold, one error for each: a required one that is empty, and one with a line break, which would
 * add or change lines of the signed text.
 *
 * @param fields - The message fields.
 * @returns The errors, none when every field can be written on its line.
 * @internal
 */
export function lineErrors(fields: SiwxMessageFields): string[] {
  const errors: string[] = [];
  for (const name of REQUIRED_FIELDS) {
    const value: unknown = fields[name];
    if (typeof value !== 'string' || value.trim().length === 0) {
      errors.push(`${name} is required. Got: ${JSON.stringify(value) ?? 'undefined'}`);
    }
  }
  const hasLineBreak = (value: unknown) => typeof value === 'string' && /[\r\n]/.test(value);
  for (const name of SINGLE_LINE_FIELDS) {
    if (hasLineBreak(fields[name])) errors.push(`${name} must not contain line breaks.`);
  }
  if (fields.resources?.some(hasLineBreak)) errors.push('resources must not contain line breaks.');
  return errors;
}

/**
 * The text of a message.
 *
 * @param fields - The message fields; `address` and `chainId` are not read.
 * @param text - The text of their chain family.
 * @param account - The plain address and the chain as the text names it.
 * @returns The lines of the message, joined with `\n`.
 * @internal
 */
export function formatMessage(
  { domain, uri, version, nonce, issuedAt, ...optional }: SiwxMessageFields,
  text: MessageText,
  { address, chain }: { address: string; chain: WrittenChain },
): string {
  const { expirationTime, notBefore, requestId } = optional;
  const statement = optional.statement || text.defaultStatement;
  const resources = [...('resource' in chain ? [chain.resource] : []), ...(optional.resources ?? [])];

  const lines: string[] = [`${domain} wants you to sign in with your ${text.accountName} account:`, address, ''];
  if (statement) lines.push(statement);
  lines.push('', `URI: ${uri}`, `Version: ${version}`);
  if ('line' in chain) lines.push(`Chain ID: ${chain.line}`);
  lines.push(`Nonce: ${nonce}`, `Issued At: ${issuedAt}`);

  if (expirationTime) {
    lines.push(`Expiration Time: ${expirationTime}`);
  }

  if (notBefore) {
    lines.push(`Not Before: ${notBefore}`);
  }

  if (requestId) {
    lines.push(`Request ID: ${requestId}`);
  }

  if (resources.length > 0) {
    lines.push('Resources:', ...resources.map((resource) => `- ${resource}`));
  }

  return lines.join('\n');
}

/**
 * Formats CAIP-122 message fields into the plain-text message that the wallet signs. Optional fields are omitted when
 * empty.
 *
 * The message keeps to the letter of the standard wallets read, so that each of them recognizes the sign-in and compares
 * its domain with the page, and the strict ones, which show no request for a text that leaves the standard, take it too.
 *
 * - For an EVM account it is that of EIP-4361 (Sign-In with Ethereum): `… sign in with your Ethereum account:`, the plain
 *   address, the number of the chain. Give the address in its EIP-55 form, as `getAddress` of `viem` returns it: it is
 *   written as given, and in other letters a wallet shows an ordinary message instead of a sign-in. Give the chain the
 *   wallet is on: some wallets show no request for another one.
 * - For a Solana account it is that of Sign-In with Solana: `… sign in with your Solana account:`, the plain address, and
 *   always a statement, because some wallets show no request without one: `Sign in to prove that you own this account.`
 *   where you give none. The chain is the first of the resources, as its CAIP-2 chain ID, and not on a line `Chain ID`: a
 *   wallet compares that line with the network selected in it, which an app cannot ask for, and shows no request when
 *   they differ. So the sign-in works whatever network the wallet is on.
 *
 * Pure function. It throws for what the message cannot hold: a required field that is empty, a line break, an `address`
 * that is not a CAIP-10 account ID on the chain of `chainId`, and whatever the standard does not allow, such as a
 * `statement` that is not ASCII. Whether a message may be accepted, by its time and your policy, is for
 * {@link validateMessage}, which verifiers run.
 *
 * @param fields - The message fields to format.
 * @returns The message lines joined with `\n`, ready to be signed and parseable by {@link parseMessage}.
 * @throws {@link SiwxValidationError} When the message cannot hold a field. Its `errors` name every such field, and the
 * character that is not allowed.
 *
 * @example
 * ```ts
 * const message = buildMessage({
 *   domain: 'app.tuwa.io',
 *   address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
 *   uri: 'https://app.tuwa.io',
 *   version: '1',
 *   chainId: 'eip155:1',
 *   nonce: generateNonce(),
 *   issuedAt: new Date().toISOString(),
 *   statement: 'Sign in to TUWA.',
 * });
 * ```
 */
export function buildMessage(fields: SiwxMessageFields): string {
  const errors = lineErrors(fields);
  if (errors.length > 0) throw new SiwxValidationError(errors);

  const { address, chainId } = fields;
  const account = parseCaip10AccountId(address);
  if (!account || !Object.hasOwn(MESSAGE_TEXTS, account.namespace)) {
    throw new SiwxValidationError([
      `address must be the CAIP-10 ID (namespace:chainRef:address) of an EVM or a Solana account. Got: "${address}"`,
    ]);
  }
  const text = MESSAGE_TEXTS[account.namespace as SiwxChainNamespace];

  const chain = text.writeChain(chainId);
  const otherChain = validateAccountChain(address, chainId);
  if (otherChain) errors.push(otherChain);
  else if (!chain) errors.push(`chainId must have the form ${text.chainForm}. Got: "${chainId}"`);
  errors.push(...grammarErrors(fields, text.standard));
  if (!chain || errors.length > 0) throw new SiwxValidationError(errors);

  return formatMessage(fields, text, { address: account.address, chain });
}
