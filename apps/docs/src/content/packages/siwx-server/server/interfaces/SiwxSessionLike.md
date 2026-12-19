# SiwxSessionLike

Defined in: siwx-core/src/validateMessage.ts:377

Minimal shape of a SIWX session or parsed CAIP-122 message accepted by [isSessionMatchingTarget](/packages/siwx-server/server/functions/isSessionMatchingTarget.md).

## Properties

### address

> **address**: `string`

Defined in: siwx-core/src/validateMessage.ts:379

CAIP-10 account ID of the session, e.g. `eip155:1:0xAb58…`.

***

### chainId?

> `optional` **chainId?**: `string`

Defined in: siwx-core/src/validateMessage.ts:381

CAIP-2 chain ID of the session, e.g. `eip155:1`.
