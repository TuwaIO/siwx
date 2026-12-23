# SiwxJwtPayload

Defined in: [siwx-server/src/types.ts:413](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L413)

Claims of a JWT issued for a SIWX session. Times are Unix seconds.

## Indexable

> \[`claim`: `string`\]: `unknown`

Custom claims added when the token was signed.

## Properties

### aud?

> `optional` **aud?**: `string` \| `string`[]

Defined in: [siwx-server/src/types.ts:423](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L423)

Audience, when one was set.

***

### caip10

> **caip10**: `string`

Defined in: [siwx-server/src/types.ts:431](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L431)

The signed-in CAIP-10 account as it was signed, with Solana chain IDs in their genesis-hash form.

***

### chain\_id

> **chain\_id**: `string`

Defined in: [siwx-server/src/types.ts:433](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L433)

The CAIP-2 chain ID of the sign-in, with Solana chain IDs in their genesis-hash form.

***

### exp

> **exp**: `number`

Defined in: [siwx-server/src/types.ts:427](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L427)

Expiration time.

***

### iat

> **iat**: `number`

Defined in: [siwx-server/src/types.ts:425](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L425)

Issued at.

***

### iss

> **iss**: `string`

Defined in: [siwx-server/src/types.ts:415](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L415)

Issuer: the URL of your app.

***

### jti

> **jti**: `string`

Defined in: [siwx-server/src/types.ts:429](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L429)

Unique token ID: 16 random bytes, base64url.

***

### sub

> **sub**: `string`

Defined in: [siwx-server/src/types.ts:421](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L421)

Subject: a stable ID of the user. By default the user ID bound with `bindSubject`, otherwise the account: without
its chain for a wallet that signed with its own key (`eip155:0x…` in lowercase, `solana:<address>`), with its
chain for an EVM smart contract wallet (`eip155:<chain>:0x…` in lowercase), whose owners are set on each chain.
