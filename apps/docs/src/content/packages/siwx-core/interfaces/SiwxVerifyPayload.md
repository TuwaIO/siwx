# SiwxVerifyPayload

Defined in: types.ts:203

A signed CAIP-122 message, as sent from the client to the verifier.

## Extended by

- [`EvmVerifyPayload`](/packages/siwx-evm/interfaces/EvmVerifyPayload.md)

## Properties

### message

> **message**: `string`

Defined in: types.ts:205

The exact CAIP-122 message string that was signed.

***

### signature

> **signature**: `string`

Defined in: types.ts:207

The wallet signature: hex (`0x…`) for EVM, base58 for Solana.
