/**
 * @file Solana signature verification for CAIP-122 messages.
 * Uses ed25519 cryptography via the native SubtleCrypto API (Node.js & browser compatible).
 */

import { address as solanaAddress, compileOffchainMessageV1Envelope, getOffchainMessageDecoder } from '@solana/kit';
import { parseCaip2ChainId, parseCaip10AccountId } from '@tuwaio/orbit-core';
import type { SiwxVerifyResult } from '@tuwaio/siwx-core';
import {
  parseMessage,
  SiwxUnsupportedNamespaceError,
  SiwxValidationError,
  SiwxVerificationError,
  validateMessage,
} from '@tuwaio/siwx-core';

import type { SolanaVerifyPayload } from './types';

/**
 * Decodes a base58-encoded string into a Uint8Array.
 * Used to decode Solana public keys and signatures.
 * @internal
 */
function base58ToBytes(base58: string): Uint8Array {
  const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  const alphabetMap = new Map(ALPHABET.split('').map((c, i) => [c, BigInt(i)]));

  let num = 0n;
  for (const char of base58) {
    const value = alphabetMap.get(char);
    if (value === undefined) {
      throw new SiwxVerificationError(`Invalid base58 character: "${char}"`);
    }
    num = num * 58n + value;
  }

  let leadingZeros = 0;
  for (const char of base58) {
    if (char === '1') {
      leadingZeros++;
    } else {
      break;
    }
  }

  // An all-'1' string encodes strictly `leadingZeros` zero bytes; converting `0n` to hex
  // would otherwise emit an extra 0x00 byte (e.g. 33 bytes for 32 '1's).
  if (num === 0n) {
    return new Uint8Array(leadingZeros);
  }

  let hex = num.toString(16);
  if (hex.length % 2 !== 0) {
    hex = '0' + hex;
  }

  const rawBytes: number[] = [];
  for (let i = 0; i < hex.length; i += 2) {
    rawBytes.push(parseInt(hex.slice(i, i + 2), 16));
  }

  const result = new Uint8Array(leadingZeros + rawBytes.length);
  result.set(rawBytes, leadingZeros);
  return result;
}

/**
 * The longest base58 text of the 64 bytes of an ed25519 signature. A longer one is refused before it is decoded:
 * {@link base58ToBytes} takes time by the square of the length, and a server is sent whatever text a caller chose.
 * @internal
 */
const MAX_BASE58_SIGNATURE_LENGTH = 88;

/**
 * The 16-byte signing domain that starts every Solana off-chain message: `0xff` followed by `solana offchain`.
 * @internal
 */
const OFFCHAIN_MESSAGE_SIGNING_DOMAIN = new Uint8Array([0xff, ...new TextEncoder().encode('solana offchain')]);

/**
 * Tells whether `bytes` start with the off-chain message signing domain.
 * @internal
 */
function isOffchainMessageEnvelope(bytes: Uint8Array): boolean {
  return (
    bytes.length > OFFCHAIN_MESSAGE_SIGNING_DOMAIN.length &&
    OFFCHAIN_MESSAGE_SIGNING_DOMAIN.every((byte, index) => bytes[index] === byte)
  );
}

/**
 * Decodes the bytes of a version 1 off-chain message. Throws a `SiwxVerificationError` for any other version or
 * malformed bytes.
 * @internal
 */
function decodeOffchainMessageV1(bytes: Uint8Array): { content: string; signatories: string[] } {
  let decoded: ReturnType<ReturnType<typeof getOffchainMessageDecoder>['decode']>;
  try {
    decoded = getOffchainMessageDecoder().decode(bytes);
  } catch (error) {
    throw new SiwxVerificationError(`Invalid off-chain message: ${String(error)}`);
  }
  if (decoded.version !== 1) {
    throw new SiwxVerificationError(`Unsupported off-chain message version: ${decoded.version} (expected 1)`);
  }
  return { content: decoded.content, signatories: decoded.requiredSignatories.map(({ address }) => address) };
}

/**
 * Builds the version 1 off-chain message envelope of `content` with `signatory` as its only required signatory, or
 * returns `undefined` when the content cannot be an off-chain message (for example, longer than the format allows).
 * @internal
 */
function compileOffchainEnvelope(content: string, signatory: string): Uint8Array | undefined {
  try {
    return compileOffchainMessageV1Envelope({
      version: 1,
      content,
      requiredSignatories: [{ address: solanaAddress(signatory) }],
    }).content as unknown as Uint8Array;
  } catch {
    return undefined;
  }
}

/**
 * Normalizes input payload formats into raw message bytes, CAIP-122 string, and signature bytes.
 * Handles Wallet Standard `solana:signIn` output, `Uint8Array`, and standard base58 payloads. Signed message bytes
 * that are a version 1 off-chain message are decoded: `messageString` is its content and `offchainSignatories` its
 * required signatories.
 * @internal
 */
function normalizeSolanaPayload(payload: SolanaVerifyPayload): {
  messageString: string;
  messageBytes: Uint8Array;
  signatureBytes: Uint8Array;
  offchainSignatories?: string[];
} {
  const rawPayload = 'output' in payload ? payload.output : payload;

  const rawMessage = 'signedMessage' in rawPayload ? rawPayload.signedMessage : rawPayload.message;
  const rawSignature = rawPayload.signature;

  let messageString: string;
  let messageBytes: Uint8Array;
  let offchainSignatories: string[] | undefined;

  if (rawMessage instanceof Uint8Array) {
    messageBytes = rawMessage;
    if (isOffchainMessageEnvelope(rawMessage)) {
      const offchainMessage = decodeOffchainMessageV1(rawMessage);
      messageString = offchainMessage.content;
      offchainSignatories = offchainMessage.signatories;
    } else {
      // Use fatal UTF-8 decoding so malformed byte sequences fail verification instead of
      // being silently replaced with U+FFFD before CAIP-122 parsing.
      try {
        messageString = new TextDecoder('utf-8', { fatal: true }).decode(rawMessage);
      } catch {
        throw new SiwxVerificationError('Signed message bytes are not valid UTF-8.');
      }
    }
  } else {
    messageString = rawMessage;
    messageBytes = new TextEncoder().encode(rawMessage);
  }

  let signatureBytes: Uint8Array;
  if (rawSignature instanceof Uint8Array) {
    signatureBytes = rawSignature;
  } else {
    if (rawSignature.length > MAX_BASE58_SIGNATURE_LENGTH) {
      throw new SiwxVerificationError(
        `Invalid Solana signature length: ${rawSignature.length} characters of base58 (64 bytes take ${MAX_BASE58_SIGNATURE_LENGTH} at most)`,
      );
    }
    signatureBytes = base58ToBytes(rawSignature);
  }

  return { messageString, messageBytes, signatureBytes, offchainSignatories };
}

/**
 * Checks an ed25519 signature with Web Crypto.
 * @internal
 */
async function verifyBytes(publicKey: CryptoKey, signature: Uint8Array, data: Uint8Array): Promise<boolean> {
  return globalThis.crypto.subtle.verify(
    { name: 'Ed25519' },
    publicKey,
    signature.buffer.slice(signature.byteOffset, signature.byteOffset + signature.byteLength) as ArrayBuffer,
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer,
  );
}

/**
 * Verifies a `solana` CAIP-122 message signed with ed25519.
 *
 * Parses the message, requires a `solana` chain and a 64-byte signature, runs `validateMessage` from `@tuwaio/siwx-core` (format,
 * expiration, `notBefore` and an `issuedAt` in the future), validates the message `address` with `@solana/kit` and checks the signature against
 * that public key with Web Crypto (`crypto.subtle`, algorithm `Ed25519`). Runs locally, without RPC calls. Nonce,
 * domain and policy checks are the caller's job (see `@tuwaio/siwx-server`).
 *
 * Accepts the two ways a Solana wallet signs text: the UTF-8 bytes of the message (`solana:signMessage`) or the
 * version 1 off-chain message envelope of the message (`solana:signOffchainMessage`, which hardware wallets can show
 * and sign). With a string message both are tried, since the envelope is fully determined by the text and the address
 * of the message. Signed message bytes that are a version 1 envelope are decoded, and their only required signatory
 * must be the address of the message; other off-chain message versions are rejected.
 *
 * Requires a runtime with Ed25519 support in Web Crypto (current browsers, Node.js 20+, edge runtimes).
 *
 * @param payload - `{ message, signature }` (base58 string or bytes), or a Wallet Standard `solana:signIn` output.
 * @param options - `skipExpiration` skips the check that `expirationTime` has not passed.
 * @returns `{ success: true, data }`, or `{ success: false, error }`. Never throws: decoding, parse, validation and
 * crypto errors are returned as `error`.
 *
 * @example
 * ```ts
 * const result = await verifyEd25519(solanaSignInOutput);
 * if (result.success) console.log('Authenticated:', result.data?.address);
 * ```
 */
export async function verifyEd25519(
  payload: SolanaVerifyPayload,
  options?: { skipExpiration?: boolean },
): Promise<SiwxVerifyResult> {
  try {
    const { messageString, messageBytes, signatureBytes, offchainSignatories } = normalizeSolanaPayload(payload);
    const parsed = parseMessage(messageString);

    const namespace = parseCaip2ChainId(parsed.chainId)?.namespace;
    if (namespace !== 'solana') {
      throw new SiwxUnsupportedNamespaceError(namespace ?? 'unknown');
    }

    if (signatureBytes.length !== 64) {
      throw new SiwxVerificationError(`Invalid Solana signature length: ${signatureBytes.length} bytes (expected 64)`);
    }

    const validation = validateMessage(parsed, {
      skipExpiration: options?.skipExpiration,
      policy: { enforceNotBefore: true },
    });
    if (!validation.valid) {
      throw new SiwxValidationError(validation.errors);
    }

    const account = parseCaip10AccountId(parsed.address);
    if (account?.namespace !== 'solana') {
      throw new SiwxVerificationError(`Expected solana CAIP-10 address format. Got: "${parsed.address}"`);
    }
    const rawAddress = account.address;

    // Validate the address using @solana/kit's address utility
    const validatedAddress = solanaAddress(rawAddress);
    const publicKeyBytes = base58ToBytes(validatedAddress);

    const cryptoKey = await globalThis.crypto.subtle.importKey(
      'raw',
      publicKeyBytes.buffer as ArrayBuffer,
      { name: 'Ed25519' },
      false,
      ['verify'],
    );

    let isValid: boolean;
    if (offchainSignatories) {
      // The wallet signed an off-chain message envelope: its only signatory must be the address of the message.
      if (offchainSignatories.length !== 1 || offchainSignatories[0] !== validatedAddress) {
        throw new SiwxVerificationError(
          `Off-chain message signatory must be the message address only. Got: ${offchainSignatories.join(', ')}`,
        );
      }
      isValid = await verifyBytes(cryptoKey, signatureBytes, messageBytes);
    } else {
      isValid = await verifyBytes(cryptoKey, signatureBytes, messageBytes);
      if (!isValid) {
        // Wallets that sign with `solana:signOffchainMessage` (hardware wallets among them) sign the version 1
        // off-chain message envelope of the text, which is fully determined by the text and the signer.
        const envelope = compileOffchainEnvelope(messageString, validatedAddress);
        if (envelope) isValid = await verifyBytes(cryptoKey, signatureBytes, envelope);
      }
    }

    if (!isValid) {
      throw new SiwxVerificationError(`ed25519 signature verification failed for address: ${rawAddress}`);
    }

    return { success: true, data: parsed };
  } catch (error) {
    if (error instanceof SiwxVerificationError || error instanceof SiwxValidationError) {
      return { success: false, error: error.message };
    }
    return { success: false, error: `ed25519 verification failed: ${String(error)}` };
  }
}
