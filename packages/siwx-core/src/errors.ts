/**
 * @file Error classes for the @tuwaio/siwx-core package.
 * All errors are typed and carry contextual information for proper handling.
 */

/**
 * Base class of every SIWX error. Extends the native `Error` with a machine-readable `code` (for example
 * `SIWX_PARSE_ERROR`) for programmatic handling; `name` is set to the concrete class name.
 */
export class SiwxError extends Error {
  /**
   * @param message - Human-readable description of the error.
   * @param code - Machine-readable error code, for example `SIWX_PARSE_ERROR`. Each subclass passes its own code;
   * `SIWX_ERROR` is used only by the base class.
   */
  constructor(
    message: string,
    public readonly code: string = 'SIWX_ERROR',
  ) {
    super(message);
    this.name = 'SiwxError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown by {@link parseMessage} when a string is not a well-formed CAIP-122 message (wrong header, missing
 * blank lines or missing required fields). Code: `SIWX_PARSE_ERROR`.
 */
export class SiwxParseError extends SiwxError {
  /**
   * @param message - Human-readable description of the parse failure.
   */
  constructor(message: string) {
    super(message, 'SIWX_PARSE_ERROR');
    this.name = 'SiwxParseError';
  }
}

/**
 * Signals that one or more message fields failed validation; `errors` lists every failure.
 * Code: `SIWX_VALIDATION_ERROR`.
 *
 * The chain verifiers (`verifyEip191`, `verifyEip1271`, `verifyEd25519`) raise it internally and return its
 * message in `SiwxVerifyResult.error`. {@link validateMessage} returns a result instead of throwing it.
 */
export class SiwxValidationError extends SiwxError {
  /**
   * @param errors - Descriptions of the failed checks, as returned by {@link validateMessage}.
   */
  constructor(public readonly errors: string[]) {
    super(`CAIP-122 message validation failed: ${errors.join(', ')}`, 'SIWX_VALIDATION_ERROR');
    this.name = 'SiwxValidationError';
  }
}

/**
 * Signals a failed signature check: the signature is invalid, the message was altered, or the signer does not
 * match the message `address`. Code: `SIWX_VERIFICATION_ERROR`.
 *
 * The chain verifiers raise it internally and return its message in `SiwxVerifyResult.error`.
 */
export class SiwxVerificationError extends SiwxError {
  /**
   * @param message - Human-readable description of the verification failure.
   */
  constructor(message: string) {
    super(message, 'SIWX_VERIFICATION_ERROR');
    this.name = 'SiwxVerificationError';
  }
}

/**
 * Signals that the message nonce has already been used. Code: `SIWX_NONCE_REPLAY`.
 *
 * `verifySiwxPayload` (`@tuwaio/siwx-server`) raises it internally when the nonce is in `usedNonces` and returns
 * its message in the result.
 */
export class SiwxNonceReplayError extends SiwxError {
  /**
   * @param nonce - The nonce that was detected as replayed.
   */
  constructor(public readonly nonce: string) {
    super(`Nonce has already been used: ${nonce}`, 'SIWX_NONCE_REPLAY');
    this.name = 'SiwxNonceReplayError';
  }
}

/**
 * Signals a CAIP-2 namespace that is not supported (anything other than `eip155` and `solana`), or not supported
 * by the verifier that received the message. Code: `SIWX_UNSUPPORTED_NAMESPACE`.
 *
 * The chain verifiers and `verifySiwxPayload` raise it internally and report it through their result.
 */
export class SiwxUnsupportedNamespaceError extends SiwxError {
  /**
   * @param namespace - The namespace extracted from the message `chainId`.
   */
  constructor(public readonly namespace: string) {
    super(`Unsupported CAIP-2 namespace: "${namespace}". Supported: eip155, solana`, 'SIWX_UNSUPPORTED_NAMESPACE');
    this.name = 'SiwxUnsupportedNamespaceError';
  }
}
