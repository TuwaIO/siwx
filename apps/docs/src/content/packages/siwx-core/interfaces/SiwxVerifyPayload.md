# SiwxVerifyPayload

Defined in: [types.ts:210](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L210)

A signed CAIP-122 message, as sent from the client to the verifier.

## Properties

### message

> **message**: `string`

Defined in: [types.ts:212](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L212)

The exact CAIP-122 message string that was signed.

***

### signature

> **signature**: `string`

Defined in: [types.ts:214](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L214)

The wallet signature: hex (`0x…`) for EVM, base58 for Solana.
