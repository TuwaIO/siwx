export { buildMessage } from './buildMessage';
export {
  SiwxError,
  SiwxNonceReplayError,
  SiwxParseError,
  SiwxUnsupportedNamespaceError,
  SiwxValidationError,
  SiwxVerificationError,
} from './errors';
export { parseMessage } from './parseMessage';
export { isChainIdAllowed, normalizeSolanaChainId } from './solanaChainId';
export type {
  ParsedSiwxMessage,
  SiwxChainId,
  SiwxChainNamespace,
  SiwxMessageFields,
  SiwxStatus,
  SiwxValidationResult,
  SiwxVerificationPolicy,
  SiwxVerifyPayload,
  SiwxVerifyResult,
  ValidateMessageOptions,
} from './types';
export type { SiwxSessionLike } from './validateMessage';
export { generateNonce, isSessionMatchingTarget, validateMessage, validatePolicy } from './validateMessage';
