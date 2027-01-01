# SiwxSessionLike

Defined in: [siwx-core/src/validateMessage.ts:373](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/validateMessage.ts#L373)

Minimal shape of a SIWX session or parsed CAIP-122 message accepted by [isSessionMatchingTarget](/packages/siwx-server/server/functions/isSessionMatchingTarget.md).

## Properties

### address

> **address**: `string`

Defined in: [siwx-core/src/validateMessage.ts:375](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/validateMessage.ts#L375)

CAIP-10 account ID of the session, e.g. `eip155:1:0xAb58…`.

***

### chainId?

> `optional` **chainId?**: `string`

Defined in: [siwx-core/src/validateMessage.ts:377](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/validateMessage.ts#L377)

CAIP-2 chain ID of the session, e.g. `eip155:1`.
