# SiwxPublicJwk

Defined in: [siwx-server/src/types.ts:332](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L332)

Public JSON Web Key of a JWT signing key, as published in a JWKS (see [SiwxJwks](/packages/siwx-server/server/interfaces/SiwxJwks.md)). Holds no private members.

## Properties

### alg

> **alg**: [`SiwxJwtAlgorithm`](/packages/siwx-server/server/type-aliases/SiwxJwtAlgorithm.md)

Defined in: [siwx-server/src/types.ts:346](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L346)

The algorithm the key signs with.

***

### crv?

> `optional` **crv?**: `"P-256"`

Defined in: [siwx-server/src/types.ts:336](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L336)

Curve of an EC key. Always `P-256`.

***

### e?

> `optional` **e?**: `string`

Defined in: [siwx-server/src/types.ts:344](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L344)

Public exponent of an RSA key, base64url.

***

### kid

> **kid**: `string`

Defined in: [siwx-server/src/types.ts:348](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L348)

Key ID: the RFC 7638 thumbprint of the key. Written into the `kid` header of every token the key signs.

***

### kty

> **kty**: `"EC"` \| `"RSA"`

Defined in: [siwx-server/src/types.ts:334](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L334)

Key type: `EC` for ES256, `RSA` for RS256.

***

### n?

> `optional` **n?**: `string`

Defined in: [siwx-server/src/types.ts:342](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L342)

Modulus of an RSA key, base64url.

***

### use

> **use**: `"sig"`

Defined in: [siwx-server/src/types.ts:350](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L350)

Public key use. Always `sig`.

***

### x?

> `optional` **x?**: `string`

Defined in: [siwx-server/src/types.ts:338](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L338)

x coordinate of an EC key, base64url.

***

### y?

> `optional` **y?**: `string`

Defined in: [siwx-server/src/types.ts:340](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L340)

y coordinate of an EC key, base64url.
