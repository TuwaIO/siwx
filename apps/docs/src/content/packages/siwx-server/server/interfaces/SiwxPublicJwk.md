# SiwxPublicJwk

Defined in: [siwx-server/src/types.ts:329](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L329)

Public JSON Web Key of a JWT signing key, as published in a JWKS (see [SiwxJwks](/packages/siwx-server/server/interfaces/SiwxJwks.md)). Holds no private members.

## Properties

### alg

> **alg**: [`SiwxJwtAlgorithm`](/packages/siwx-server/server/type-aliases/SiwxJwtAlgorithm.md)

Defined in: [siwx-server/src/types.ts:343](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L343)

The algorithm the key signs with.

***

### crv?

> `optional` **crv?**: `"P-256"`

Defined in: [siwx-server/src/types.ts:333](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L333)

Curve of an EC key. Always `P-256`.

***

### e?

> `optional` **e?**: `string`

Defined in: [siwx-server/src/types.ts:341](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L341)

Public exponent of an RSA key, base64url.

***

### kid

> **kid**: `string`

Defined in: [siwx-server/src/types.ts:345](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L345)

Key ID: the RFC 7638 thumbprint of the key. Written into the `kid` header of every token the key signs.

***

### kty

> **kty**: `"EC"` \| `"RSA"`

Defined in: [siwx-server/src/types.ts:331](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L331)

Key type: `EC` for ES256, `RSA` for RS256.

***

### n?

> `optional` **n?**: `string`

Defined in: [siwx-server/src/types.ts:339](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L339)

Modulus of an RSA key, base64url.

***

### use

> **use**: `"sig"`

Defined in: [siwx-server/src/types.ts:347](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L347)

Public key use. Always `sig`.

***

### x?

> `optional` **x?**: `string`

Defined in: [siwx-server/src/types.ts:335](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L335)

x coordinate of an EC key, base64url.

***

### y?

> `optional` **y?**: `string`

Defined in: [siwx-server/src/types.ts:337](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L337)

y coordinate of an EC key, base64url.
