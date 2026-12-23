# StatelessDemoTokenPayload

Defined in: [siwx-server/src/types.ts:194](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L194)

JSON payload of a stateless demo session token (see [signStatelessDemoSession](/packages/siwx-server/server/functions/signStatelessDemoSession.md)). The token is signed, not
encrypted: anyone holding it can read these fields.

## Properties

### address

> **address**: `string`

Defined in: [siwx-server/src/types.ts:198](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L198)

CAIP-10 account ID of the session.

***

### chainId

> **chainId**: `string`

Defined in: [siwx-server/src/types.ts:200](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L200)

CAIP-2 chain ID of the session.

***

### domain

> **domain**: `string`

Defined in: [siwx-server/src/types.ts:202](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L202)

Domain of the signed message.

***

### expirationTime?

> `optional` **expirationTime?**: `string`

Defined in: [siwx-server/src/types.ts:208](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L208)

Expiry of the token: the message `expirationTime` (capped by the token TTL), or the issuing time plus the token TTL.

***

### issuedAt

> **issuedAt**: `string`

Defined in: [siwx-server/src/types.ts:206](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L206)

`issuedAt` of the signed message.

***

### mode

> **mode**: `"demo"`

Defined in: [siwx-server/src/types.ts:212](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L212)

Token mode.

***

### nonce

> **nonce**: `string`

Defined in: [siwx-server/src/types.ts:204](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L204)

Nonce of the signed message.

***

### sessionId

> **sessionId**: `string`

Defined in: [siwx-server/src/types.ts:210](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L210)

Random ID of the token.

***

### version

> **version**: `1`

Defined in: [siwx-server/src/types.ts:196](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L196)

Token format version.
