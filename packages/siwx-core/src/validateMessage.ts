/**
 * @file CAIP-122 message field validators.
 * Provides individual validators and a composite `validateMessage` function.
 */

import { isSameAddress, parseCaip2ChainId, parseCaip10AccountId } from '@tuwaio/orbit-core';

import { isChainIdAllowed, normalizeSolanaChainId } from './solanaChainId';
import type { SiwxMessageFields, SiwxValidationResult, SiwxVerificationPolicy, ValidateMessageOptions } from './types';

/**
 * The characters of an RFC 3986 authority (`[userinfo@]host[:port]`, IP literals in brackets), which EIP-4361 and
 * CAIP-122 require for `domain`. Browsers give the host in this form (`location.host`, IDN hosts in punycode).
 * @internal
 */
export const AUTHORITY_REGEX = /^[A-Za-z0-9\-._~%!$&'()*+,;=:@[\]]+$/;

/** Regex for RFC 3986 URI validation (single-line HTTP(S) subset without line breaks). */
const URI_REGEX = /^https?:\/\/[^\r\n]+$/;

/** Regex for ISO 8601 datetime string validation. */
const ISO_8601_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Validates that the `domain` field is a non-empty string.
 *
 * @param domain - The domain string to validate.
 * @returns An error string if invalid, or undefined if valid.
 */
function validateDomain(domain: string): string | undefined {
  if (!domain || domain.trim().length === 0) {
    return 'domain must be a non-empty string.';
  }
  // Reject both LF and CR to match buildMessage and prevent single-line field splitting.
  if (/[\r\n]/.test(domain)) {
    return 'domain must not contain newline characters.';
  }
  if (!AUTHORITY_REGEX.test(domain)) {
    return `domain must be an RFC 3986 authority such as "app.example.com" or "localhost:3000". Got: ${JSON.stringify(domain)}`;
  }
  return undefined;
}

/**
 * Validates that the `address` field is a CAIP-10 account ID (`parseCaip10AccountId` of `@tuwaio/orbit-core`: the
 * CAIP-10 grammar, and an EVM or Solana address valid for its chain).
 *
 * @param address - The account address string to validate.
 * @returns An error string if invalid, or undefined if valid.
 */
function validateAddress(address: string): string | undefined {
  if (/[\r\n]/.test(address) || !parseCaip10AccountId(address)) {
    return `address must be CAIP-10 compliant (namespace:chainRef:address). Got: "${address}"`;
  }
  return undefined;
}

/**
 * Validates that the `uri` field is a valid RFC 3986 URI.
 *
 * @param uri - The URI string to validate.
 * @returns An error string if invalid, or undefined if valid.
 */
function validateUri(uri: string): string | undefined {
  if (!URI_REGEX.test(uri)) {
    return `uri must be a valid RFC 3986 URI starting with http(s)://. Got: "${uri}"`;
  }
  return undefined;
}

/**
 * Validates that the `chainId` field is a CAIP-2 chain ID (`parseCaip2ChainId` of `@tuwaio/orbit-core`).
 *
 * @param chainId - The chain ID string to validate.
 * @returns An error string if invalid, or undefined if valid.
 */
function validateChainId(chainId: string): string | undefined {
  if (!parseCaip2ChainId(chainId)) {
    return `chainId must be a valid CAIP-2 identifier (namespace:reference). Got: "${chainId}"`;
  }
  return undefined;
}

/**
 * Validates that the account is one of the chain of the message. The signature of a contract wallet is checked on the chain of
 * `chainId`, and the session is of the account: with two chains, whoever controls an address on one network would sign in as the
 * same address on another, where it may have other owners.
 *
 * @param address - The account address string.
 * @param chainId - The chain ID string.
 * @returns An error string if the chains differ, or undefined if they are one, or if either is invalid (its own validator says so).
 */
function validateAccountChain(address: string, chainId: string): string | undefined {
  const account = parseCaip10AccountId(address);
  if (!account || !parseCaip2ChainId(chainId)) return undefined;
  if (normalizeSolanaChainId(account.chainId) === normalizeSolanaChainId(chainId)) return undefined;
  return `address is an account of "${account.chainId}", and chainId is "${chainId}": a sign-in is of one chain.`;
}

/**
 * Validates that the `nonce` field is a non-empty alphanumeric string of at least 8 characters.
 *
 * @param nonce - The nonce string to validate.
 * @returns An error string if invalid, or undefined if valid.
 */
function validateNonce(nonce: string): string | undefined {
  if (!nonce || nonce.length < 8) {
    return `nonce must be at least 8 characters long. Got length: ${nonce?.length ?? 0}`;
  }
  if (!/^[a-zA-Z0-9]+$/.test(nonce)) {
    return `nonce must be alphanumeric. Got: "${nonce}"`;
  }
  return undefined;
}

/**
 * Validates that a datetime string has the form of ISO 8601. That it names a moment that exists, and no thirteenth
 * month, is for {@link validatePolicy}, whose rules read it.
 *
 * @param value - The datetime string to validate.
 * @param fieldName - The field name for error context.
 * @returns An error string if invalid, or undefined if valid.
 */
function validateIsoDatetime(value: string, fieldName: string): string | undefined {
  if (!ISO_8601_REGEX.test(value)) {
    return `${fieldName} must be a valid ISO 8601 datetime string. Got: "${value}"`;
  }
  return undefined;
}

/**
 * Validates that the message's `expirationTime`, if present, has not yet passed.
 *
 * @param expirationTime - The ISO 8601 expiration datetime string. One that does not exist is told by {@link validatePolicy}.
 * @param now - Optional reference date (defaults to current date).
 * @param clockSkewSeconds - Allowed clock skew in seconds (defaults to 0).
 * @returns An error string if the session is expired, or undefined if valid.
 */
function validateExpiration(
  expirationTime: string,
  now: Date = new Date(),
  clockSkewSeconds: number = 0,
): string | undefined {
  if (Date.parse(expirationTime) + clockSkewSeconds * 1000 < now.getTime()) {
    return `Message has expired. expirationTime was: ${expirationTime}`;
  }
  return undefined;
}

/**
 * Checks message fields against a {@link SiwxVerificationPolicy}: domain, URI, allowed chains, required
 * `expirationTime`, `issuedAt` age and future skew, `notBefore` and maximum session lifetime. See the policy fields
 * for the exact matching rules.
 *
 * Pure function; it reports violations instead of throwing and does not check field formats (see
 * {@link validateMessage}, which always runs this function). A date that a rule needs and that cannot be read is a
 * violation too: the rule is not kept.
 *
 * @param fields - The message fields to check.
 * @param policy - The policy to enforce. When omitted, no check runs and an empty array is returned; an empty
 * object still applies the `issuedAt` future skew and `notBefore` checks.
 * @param now - Reference time for the timing checks. Defaults to the current time.
 * @returns A human-readable description of every violation; empty when the fields satisfy the policy.
 */
export function validatePolicy(
  fields: SiwxMessageFields,
  policy?: SiwxVerificationPolicy,
  now: Date = new Date(),
): string[] {
  if (!policy) return [];
  const errors: string[] = [];

  // 1. Domain match
  if (policy.expectedDomain !== undefined) {
    const expected = Array.isArray(policy.expectedDomain) ? policy.expectedDomain : [policy.expectedDomain];
    const isDomainMatch = expected.some((d) => d.toLowerCase() === fields.domain.toLowerCase());
    if (!isDomainMatch) {
      errors.push(`Domain mismatch. Expected: [${expected.join(', ')}], Received: "${fields.domain}"`);
    }
  }

  // 2. URI match (supports exact match, origin matching, and subpath prefix matching)
  if (policy.expectedUri !== undefined) {
    const expected = Array.isArray(policy.expectedUri) ? policy.expectedUri : [policy.expectedUri];
    const isUriMatch = expected.some((exp) => {
      if (fields.uri === exp) return true;
      const cleanExp = exp.endsWith('/') ? exp.slice(0, -1) : exp;
      if (fields.uri.startsWith(`${cleanExp}/`)) return true;
      try {
        const fieldUrl = new URL(fields.uri);
        const expUrl = new URL(exp);
        return fieldUrl.origin.toLowerCase() === expUrl.origin.toLowerCase();
      } catch {
        return false;
      }
    });
    if (!isUriMatch) {
      errors.push(`URI mismatch. Expected: [${expected.join(', ')}], Received: "${fields.uri}"`);
    }
  }

  // 3. Allowed chain IDs (exact CAIP-2 match, so `eip155:1` never allows `solana:1`; a Solana cluster matches under
  // its name and its genesis-hash ID)
  if (!isChainIdAllowed(fields.chainId, policy.allowedChainIds)) {
    errors.push(`Chain ID "${fields.chainId}" is not allowed. Allowed: [${policy.allowedChainIds?.join(', ')}]`);
  }

  // 4. Require expirationTime
  if (policy.requireExpirationTime && !fields.expirationTime) {
    errors.push('expirationTime is required by verification policy.');
  }

  const clockSkew = policy.clockSkewSeconds ?? 60;

  // Nothing is later or earlier than a date that cannot be read, so without an error of its own it would keep every rule
  const timeOf = (field: 'issuedAt' | 'notBefore' | 'expirationTime', value: string): number => {
    const time = Date.parse(value);
    if (isNaN(time)) errors.push(`${field} is not a date that exists: "${value}"`);
    return time;
  };
  const issuedAt = timeOf('issuedAt', fields.issuedAt);

  // 5. Max issuedAt age
  if (policy.maxIssuedAtAgeSeconds !== undefined) {
    const ageSeconds = (now.getTime() - issuedAt) / 1000;
    if (ageSeconds > policy.maxIssuedAtAgeSeconds + clockSkew) {
      errors.push(
        `Message issuedAt "${fields.issuedAt}" is older than the allowed max age of ${policy.maxIssuedAtAgeSeconds} seconds`,
      );
    }
  }

  // 6. Future issuedAt beyond clock skew
  if (issuedAt - now.getTime() > clockSkew * 1000) {
    errors.push(
      `Message issuedAt "${fields.issuedAt}" is in the future beyond allowed clock skew of ${clockSkew} seconds`,
    );
  }

  // 7. NotBefore enforcement
  if (fields.notBefore && policy.enforceNotBefore !== false) {
    if (timeOf('notBefore', fields.notBefore) - now.getTime() > clockSkew * 1000) {
      errors.push(`Message not valid before ${fields.notBefore}`);
    }
  }

  // 8. Max session lifetime
  if (fields.expirationTime) {
    const lifetimeSeconds = (timeOf('expirationTime', fields.expirationTime) - issuedAt) / 1000;
    if (policy.maxSessionLifetimeSeconds !== undefined && lifetimeSeconds > policy.maxSessionLifetimeSeconds) {
      errors.push(
        `Session lifetime of ${lifetimeSeconds} seconds exceeds maximum allowed lifetime of ${policy.maxSessionLifetimeSeconds} seconds`,
      );
    }
  }

  return errors;
}

/**
 * Validates the format of CAIP-122 message fields and, optionally, a verification policy. Collects every failure
 * instead of stopping at the first one.
 *
 * Checks: non-empty single-line `domain`, CAIP-10 `address`, `http(s)://` `uri`, `version` `"1"`, CAIP-2 `chainId`, an
 * `address` on the chain of `chainId` (a Solana cluster is one chain under its name and its genesis hash), alphanumeric `nonce` of at least 8 characters, ISO 8601 `issuedAt` / `expirationTime` / `notBefore`, single-line
 * `statement`, and that `expirationTime` (plus the policy clock skew, 60 seconds by default) has not passed.
 * Then it runs {@link validatePolicy} with `options.policy`, or with an empty policy: so dates that do not exist,
 * `issuedAt` in the future and a `notBefore` that has not been reached are always rejected (`notBefore` unless
 * `enforceNotBefore` is `false`), and the other policy rules apply only when set. Timing checks use the current time.
 *
 * Does not verify the signature; the chain packages and `@tuwaio/siwx-server` do that and call this function.
 *
 * @param fields - The message fields to validate.
 * @param options - Skip the expiration check or enforce a {@link SiwxVerificationPolicy} (see {@link validatePolicy}).
 * @returns `{ valid: true, errors: [] }`, or `valid: false` with a description of every failed check.
 *
 * @example
 * ```ts
 * const result = validateMessage(parsedMessage, {
 *   policy: { expectedDomain: 'tuwa.io', requireExpirationTime: true },
 * });
 * if (!result.valid) {
 *   console.error(result.errors);
 * }
 * ```
 */
export function validateMessage(fields: SiwxMessageFields, options?: ValidateMessageOptions): SiwxValidationResult {
  const errors: string[] = [];

  const domainError = validateDomain(fields.domain);
  if (domainError) errors.push(domainError);

  const addressError = validateAddress(fields.address);
  if (addressError) errors.push(addressError);

  const uriError = validateUri(fields.uri);
  if (uriError) errors.push(uriError);

  if (fields.version !== '1') {
    errors.push(`version must be "1". Got: "${fields.version}"`);
  }

  const chainIdError = validateChainId(fields.chainId);
  if (chainIdError) errors.push(chainIdError);

  const accountChainError = validateAccountChain(fields.address, fields.chainId);
  if (accountChainError) errors.push(accountChainError);

  const nonceError = validateNonce(fields.nonce);
  if (nonceError) errors.push(nonceError);

  const issuedAtError = validateIsoDatetime(fields.issuedAt, 'issuedAt');
  if (issuedAtError) errors.push(issuedAtError);

  const clockSkew = options?.policy?.clockSkewSeconds ?? 60;

  if (fields.expirationTime) {
    const expirationFormatError = validateIsoDatetime(fields.expirationTime, 'expirationTime');
    if (expirationFormatError) {
      errors.push(expirationFormatError);
    } else if (!options?.skipExpiration) {
      const expirationError = validateExpiration(fields.expirationTime, new Date(), clockSkew);
      if (expirationError) errors.push(expirationError);
    }
  }

  if (fields.notBefore) {
    const notBeforeError = validateIsoDatetime(fields.notBefore, 'notBefore');
    if (notBeforeError) errors.push(notBeforeError);
  }

  // Reject both LF and CR across all remaining single-line fields to match buildMessage.
  if (fields.statement && /[\r\n]/.test(fields.statement)) {
    errors.push('statement must not contain newline characters.');
  }

  if (fields.requestId && /[\r\n]/.test(fields.requestId)) {
    errors.push('requestId must not contain newline characters.');
  }

  if (fields.resources?.some((resource) => /[\r\n]/.test(resource))) {
    errors.push('resources must not contain newline characters.');
  }

  // Timing rules (future issuedAt, notBefore) apply even without a policy; the other rules only when set.
  errors.push(...validatePolicy(fields, options?.policy ?? {}));

  return { valid: errors.length === 0, errors };
}

/**
 * Generates a random CAIP-122 nonce: 16 bytes from `globalThis.crypto.getRandomValues`, hex-encoded.
 * Works in browsers, Node.js 22+ and edge runtimes that provide the Web Crypto API.
 *
 * @returns A 32-character lowercase hexadecimal string.
 * @throws {TypeError} If `globalThis.crypto` is not available in the runtime.
 *
 * @example
 * ```ts
 * const nonce = generateNonce(); // e.g., "a4f3b2c1d0e5f6789..."
 * ```
 */
export function generateNonce(): string {
  const array = new Uint8Array(16);
  globalThis.crypto.getRandomValues(array);
  return Array.from(array)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Minimal shape of a SIWX session or parsed CAIP-122 message accepted by {@link isSessionMatchingTarget}.
 */
export interface SiwxSessionLike {
  /** CAIP-10 account ID of the session, e.g. `eip155:1:0xAb58…`. */
  address: string;
  /** CAIP-2 chain ID of the session, e.g. `eip155:1`. */
  chainId?: string;
}

/**
 * Checks whether a SIWX session belongs to a given wallet address and, optionally, chain. Use it on the server to
 * make sure the signed-in account is the one a request acts on.
 *
 * The session account is read with `parseCaip10AccountId` of `@tuwaio/orbit-core`; a session whose account is not a
 * valid `eip155` or `solana` CAIP-10 account ID never matches. A CAIP-10 target must have the session's namespace (any
 * of its chains); a plain target that starts with `0x` only matches `eip155:` sessions, any other plain target only
 * `solana:` sessions. EVM accounts are compared case-insensitively, Solana accounts case-sensitively. The chain is
 * compared only when `targetChainId` is given and the session has a `chainId`; a Solana cluster matches under its name
 * (`devnet`, `solana:devnet`) and its genesis-hash chain ID (see {@link normalizeSolanaChainId}).
 *
 * @param session - The session or parsed message to check. `null` and `undefined` never match.
 * @param targetAddress - The expected account, as a plain address or a CAIP-10 account ID.
 * @param targetChainId - Optional expected chain, as a chain reference (`1`, `'1'`) or a CAIP-2 ID (`'eip155:1'`).
 * @returns `true` if the session matches the address and, when given, the chain; otherwise `false`.
 *
 * @example
 * ```ts
 * const session = { address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B', chainId: 'eip155:1' };
 *
 * isSessionMatchingTarget(session, '0xab5801a7d398351b8be11c439e05c5b3259aec9b', 1); // true
 * isSessionMatchingTarget(session, '0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B', 'eip155:10'); // false
 * ```
 */
export function isSessionMatchingTarget(
  session: SiwxSessionLike | null | undefined,
  targetAddress: string,
  targetChainId?: string | number,
): boolean {
  if (!session || !session.address || !targetAddress) {
    return false;
  }

  const account = parseCaip10AccountId(session.address);
  if (!account || (account.namespace !== 'eip155' && account.namespace !== 'solana')) {
    return false;
  }
  const isEvmSession = account.namespace === 'eip155';

  // 1. The target is a CAIP-10 account ID of the session's namespace, or a plain address of its kind
  let targetAccount = targetAddress;
  if (targetAddress.includes(':')) {
    const target = parseCaip10AccountId(targetAddress);
    if (target?.namespace !== account.namespace) return false;
    targetAccount = target.address;
  } else if (targetAddress.startsWith('0x') !== isEvmSession) {
    return false;
  }

  // 2. Account address equality check (case-insensitive for EVM, case-sensitive for Solana)
  if (!isSameAddress(account.namespace, account.address, targetAccount)) {
    return false;
  }

  // 3. Optional chainId alignment check
  if (targetChainId !== undefined && targetChainId !== null && session.chainId) {
    const rawTargetChain = String(targetChainId);
    const targetCaip2 = normalizeSolanaChainId(
      rawTargetChain.includes(':') ? rawTargetChain : `${account.namespace}:${rawTargetChain}`,
    );
    if (normalizeSolanaChainId(session.chainId) !== targetCaip2 && session.chainId !== rawTargetChain) {
      return false;
    }
  }

  return true;
}
