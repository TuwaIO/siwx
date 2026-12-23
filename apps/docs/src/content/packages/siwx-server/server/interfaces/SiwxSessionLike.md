# SiwxSessionLike

Defined in: [siwx-core/src/validateMessage.ts:374](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/validateMessage.ts#L374)

Minimal shape of a SIWX session or parsed CAIP-122 message accepted by [isSessionMatchingTarget](/packages/siwx-server/server/functions/isSessionMatchingTarget.md).

## Properties

### address

> **address**: `string`

Defined in: [siwx-core/src/validateMessage.ts:376](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/validateMessage.ts#L376)

CAIP-10 account ID of the session, e.g. `eip155:1:0xAb58…`.

***

### chainId?

> `optional` **chainId?**: `string`

Defined in: [siwx-core/src/validateMessage.ts:378](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/validateMessage.ts#L378)

CAIP-2 chain ID of the session, e.g. `eip155:1`.
