# SiwxJwtKey

Defined in: [siwx-server/src/types.ts:356](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L356)

A JWT signing key, created by `importSiwxJwtKey`.

## Properties

### alg

> **alg**: [`SiwxJwtAlgorithm`](/packages/siwx-server/server/type-aliases/SiwxJwtAlgorithm.md)

Defined in: [siwx-server/src/types.ts:358](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L358)

The algorithm the key signs with.

***

### kid

> **kid**: `string`

Defined in: [siwx-server/src/types.ts:360](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L360)

Key ID: the RFC 7638 thumbprint of the key.

***

### privateKey

> **privateKey**: `CryptoKey`

Defined in: [siwx-server/src/types.ts:362](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L362)

The private key. Not extractable, usable only to sign.

***

### publicJwk

> **publicJwk**: [`SiwxPublicJwk`](/packages/siwx-server/server/interfaces/SiwxPublicJwk.md)

Defined in: [siwx-server/src/types.ts:364](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L364)

The public key to publish in the JWKS.
