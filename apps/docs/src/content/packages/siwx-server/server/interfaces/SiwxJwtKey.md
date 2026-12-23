# SiwxJwtKey

Defined in: [siwx-server/src/types.ts:353](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L353)

A JWT signing key, created by `importSiwxJwtKey`.

## Properties

### alg

> **alg**: [`SiwxJwtAlgorithm`](/packages/siwx-server/server/type-aliases/SiwxJwtAlgorithm.md)

Defined in: [siwx-server/src/types.ts:355](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L355)

The algorithm the key signs with.

***

### kid

> **kid**: `string`

Defined in: [siwx-server/src/types.ts:357](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L357)

Key ID: the RFC 7638 thumbprint of the key.

***

### privateKey

> **privateKey**: `CryptoKey`

Defined in: [siwx-server/src/types.ts:359](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L359)

The private key. Not extractable, usable only to sign.

***

### publicJwk

> **publicJwk**: [`SiwxPublicJwk`](/packages/siwx-server/server/interfaces/SiwxPublicJwk.md)

Defined in: [siwx-server/src/types.ts:361](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L361)

The public key to publish in the JWKS.
