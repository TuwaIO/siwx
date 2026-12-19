# SiwxSessionLike

Defined in: validateMessage.ts:377

Minimal shape of a SIWX session or parsed CAIP-122 message accepted by [isSessionMatchingTarget](/packages/siwx-core/functions/isSessionMatchingTarget.md).

## Properties

### address

> **address**: `string`

Defined in: validateMessage.ts:379

CAIP-10 account ID of the session, e.g. `eip155:1:0xAb58…`.

***

### chainId?

> `optional` **chainId?**: `string`

Defined in: validateMessage.ts:381

CAIP-2 chain ID of the session, e.g. `eip155:1`.
