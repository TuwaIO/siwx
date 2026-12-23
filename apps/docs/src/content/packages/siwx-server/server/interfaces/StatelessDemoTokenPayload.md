# StatelessDemoTokenPayload

Defined in: [siwx-server/src/types.ts:197](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L197)

JSON payload of a stateless demo session token (see [signStatelessDemoSession](/packages/siwx-server/server/functions/signStatelessDemoSession.md)). The token is signed, not
encrypted: anyone holding it can read these fields.

## Properties

### address

> **address**: `string`

Defined in: [siwx-server/src/types.ts:201](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L201)

CAIP-10 account ID of the session.

***

### chainId

> **chainId**: `string`

Defined in: [siwx-server/src/types.ts:203](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L203)

CAIP-2 chain ID of the session.

***

### domain

> **domain**: `string`

Defined in: [siwx-server/src/types.ts:205](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L205)

Domain of the signed message.

***

### expirationTime?

> `optional` **expirationTime?**: `string`

Defined in: [siwx-server/src/types.ts:211](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L211)

Expiry of the token: the message `expirationTime` (capped by the token TTL), or the issuing time plus the token TTL.

***

### issuedAt

> **issuedAt**: `string`

Defined in: [siwx-server/src/types.ts:209](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L209)

`issuedAt` of the signed message.

***

### mode

> **mode**: `"demo"`

Defined in: [siwx-server/src/types.ts:215](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L215)

Token mode.

***

### nonce

> **nonce**: `string`

Defined in: [siwx-server/src/types.ts:207](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L207)

Nonce of the signed message.

***

### sessionId

> **sessionId**: `string`

Defined in: [siwx-server/src/types.ts:213](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L213)

Random ID of the token.

***

### version

> **version**: `1`

Defined in: [siwx-server/src/types.ts:199](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L199)

Token format version.
