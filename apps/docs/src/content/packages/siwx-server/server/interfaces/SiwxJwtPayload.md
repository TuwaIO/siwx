# SiwxJwtPayload

Defined in: [siwx-server/src/types.ts:410](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L410)

Claims of a JWT issued for a SIWX session. Times are Unix seconds.

## Indexable

> \[`claim`: `string`\]: `unknown`

Custom claims added when the token was signed.

## Properties

### aud?

> `optional` **aud?**: `string` \| `string`[]

Defined in: [siwx-server/src/types.ts:420](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L420)

Audience, when one was set.

***

### caip10

> **caip10**: `string`

Defined in: [siwx-server/src/types.ts:428](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L428)

The signed-in CAIP-10 account as it was signed, with Solana chain IDs in their genesis-hash form.

***

### chain\_id

> **chain\_id**: `string`

Defined in: [siwx-server/src/types.ts:430](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L430)

The CAIP-2 chain ID of the sign-in, with Solana chain IDs in their genesis-hash form.

***

### exp

> **exp**: `number`

Defined in: [siwx-server/src/types.ts:424](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L424)

Expiration time.

***

### iat

> **iat**: `number`

Defined in: [siwx-server/src/types.ts:422](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L422)

Issued at.

***

### iss

> **iss**: `string`

Defined in: [siwx-server/src/types.ts:412](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L412)

Issuer: the URL of your app.

***

### jti

> **jti**: `string`

Defined in: [siwx-server/src/types.ts:426](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L426)

Unique token ID: 16 random bytes, base64url.

***

### sub

> **sub**: `string`

Defined in: [siwx-server/src/types.ts:418](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L418)

Subject: a stable ID of the user. By default the user ID bound with `bindSubject`, otherwise the account: without
its chain for a wallet that signed with its own key (`eip155:0x…` in lowercase, `solana:<address>`), with its
chain for an EVM smart contract wallet (`eip155:<chain>:0x…` in lowercase), whose owners are set on each chain.
