# SiwxJwtPayload

Defined in: [siwx-server/src/types.ts:390](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L390)

Claims of a JWT issued for a SIWX session. Times are Unix seconds.

## Indexable

> \[`claim`: `string`\]: `unknown`

Custom claims added when the token was signed.

## Properties

### aud?

> `optional` **aud?**: `string` \| `string`[]

Defined in: [siwx-server/src/types.ts:400](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L400)

Audience, when one was set.

***

### caip10

> **caip10**: `string`

Defined in: [siwx-server/src/types.ts:408](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L408)

The signed-in CAIP-10 account as it was signed, with Solana chain IDs in their genesis-hash form.

***

### chain\_id

> **chain\_id**: `string`

Defined in: [siwx-server/src/types.ts:410](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L410)

The CAIP-2 chain ID of the sign-in, with Solana chain IDs in their genesis-hash form.

***

### exp

> **exp**: `number`

Defined in: [siwx-server/src/types.ts:404](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L404)

Expiration time.

***

### iat

> **iat**: `number`

Defined in: [siwx-server/src/types.ts:402](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L402)

Issued at.

***

### iss

> **iss**: `string`

Defined in: [siwx-server/src/types.ts:392](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L392)

Issuer: the URL of your app.

***

### jti

> **jti**: `string`

Defined in: [siwx-server/src/types.ts:406](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L406)

Unique token ID: 16 random bytes, base64url.

***

### sub

> **sub**: `string`

Defined in: [siwx-server/src/types.ts:398](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L398)

Subject: a stable ID of the user. By default the user ID bound with `bindSubject`, otherwise the account: without
its chain for a wallet that signed with its own key (`eip155:0x…` in lowercase, `solana:<address>`), with its
chain for an EVM smart contract wallet (`eip155:<chain>:0x…` in lowercase), whose owners are set on each chain.
