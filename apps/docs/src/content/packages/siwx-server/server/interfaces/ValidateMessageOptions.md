# ValidateMessageOptions

Defined in: siwx-core/src/types.ts:172

Options of [validateMessage](/packages/siwx-server/server/functions/validateMessage.md).

## Properties

### policy?

> `optional` **policy?**: [`SiwxVerificationPolicy`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md)

Defined in: siwx-core/src/types.ts:182

Verification policy to enforce on top of the format checks. See [validatePolicy](/packages/siwx-server/server/functions/validatePolicy.md).

***

### skipExpiration?

> `optional` **skipExpiration?**: `boolean`

Defined in: siwx-core/src/types.ts:177

Skips the check that `expirationTime` has not passed (the format is still checked).
Not recommended in production.
