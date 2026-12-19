# SiwxJwks

Defined in: [siwx-server/src/types.ts:348](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L348)

JSON Web Key Set (RFC 7517) with the public keys that verify the JWTs of SIWX sessions. Serve it at a public HTTPS
URL and give that URL to the services that accept the tokens.

## Properties

### keys

> **keys**: [`SiwxPublicJwk`](/packages/siwx-server/server/interfaces/SiwxPublicJwk.md)[]

Defined in: [siwx-server/src/types.ts:350](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L350)

The public keys.
