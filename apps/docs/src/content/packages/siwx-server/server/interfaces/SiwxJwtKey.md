# SiwxJwtKey

Defined in: [siwx-server/src/types.ts:337](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L337)

A JWT signing key, created by `importSiwxJwtKey`.

## Properties

### alg

> **alg**: [`SiwxJwtAlgorithm`](/packages/siwx-server/server/type-aliases/SiwxJwtAlgorithm.md)

Defined in: [siwx-server/src/types.ts:339](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L339)

The algorithm the key signs with.

***

### kid

> **kid**: `string`

Defined in: [siwx-server/src/types.ts:341](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L341)

Key ID: the RFC 7638 thumbprint of the key.

***

### privateKey

> **privateKey**: `CryptoKey`

Defined in: [siwx-server/src/types.ts:343](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L343)

The private key. Not extractable, usable only to sign.

***

### publicJwk

> **publicJwk**: [`SiwxPublicJwk`](/packages/siwx-server/server/interfaces/SiwxPublicJwk.md)

Defined in: [siwx-server/src/types.ts:345](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L345)

The public key to publish in the JWKS.
