# ServerVerifyResult

Defined in: [siwx-server/src/types.ts:77](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L77)

Result of [verifySiwxPayload](/packages/siwx-server/server/functions/verifySiwxPayload.md).

## Extends

- [`SiwxVerifyResult`](/packages/siwx-core/interfaces/SiwxVerifyResult.md)

## Properties

### data?

> `optional` **data?**: [`SiwxMessageFields`](/packages/siwx-server/server/interfaces/SiwxMessageFields.md)

Defined in: [siwx-core/src/types.ts:226](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L226)

The parsed message. Present only when `success` is `true`.

#### Inherited from

[`SiwxVerifyResult`](/packages/siwx-core/interfaces/SiwxVerifyResult.md).[`data`](/packages/siwx-core/interfaces/SiwxVerifyResult.md#data)

***

### error?

> `optional` **error?**: `string`

Defined in: [siwx-core/src/types.ts:230](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L230)

Human-readable reason of the failure. Present only when `success` is `false`.

#### Inherited from

[`SiwxVerifyResult`](/packages/siwx-core/interfaces/SiwxVerifyResult.md).[`error`](/packages/siwx-core/interfaces/SiwxVerifyResult.md#error)

***

### method?

> `optional` **method?**: [`SiwxVerificationMethod`](/packages/siwx-server/server/type-aliases/SiwxVerificationMethod.md)

Defined in: [siwx-server/src/types.ts:84](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L84)

How the signature was verified. Present only when `success` is `true`; pass it to [toSession](/packages/siwx-server/server/functions/toSession.md).

***

### namespace?

> `optional` **namespace?**: `"solana"` \| `"eip155"`

Defined in: [siwx-server/src/types.ts:82](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L82)

The CAIP-2 namespace whose verifier checked the signature: `eip155` or `solana`. Absent when verification
failed before the signature check.

***

### success

> **success**: `boolean`

Defined in: [siwx-core/src/types.ts:222](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L222)

`true` when the message is valid and the signature matches its `address`.

#### Inherited from

[`SiwxVerifyResult`](/packages/siwx-core/interfaces/SiwxVerifyResult.md).[`success`](/packages/siwx-core/interfaces/SiwxVerifyResult.md#success)
