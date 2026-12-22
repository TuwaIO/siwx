# SiwxApiHandlerOptions

Defined in: [siwx-server/src/next.ts:48](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L48)

## Properties

### cookieOptions?

> `optional` **cookieOptions?**: [`CookieOptions`](/packages/siwx-server/server/interfaces/CookieOptions.md)

Defined in: [siwx-server/src/next.ts:70](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L70)

Attributes of the session cookie. `maxAge` is replaced by the session TTL.

***

### jwt?

> `optional` **jwt?**: [`SiwxJwtOptions`](/packages/siwx-server/server/interfaces/SiwxJwtOptions.md)

Defined in: [siwx-server/src/next.ts:89](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L89)

Enables `GET …/token` and `GET …/jwks`: a short-lived JWT for the signed-in wallet and the public keys that verify
it, for services that accept a sign-in only as a JWT (embedded wallet providers with custom authentication such as
Coinbase CDP, identity platforms, your own services). Without it both paths return 404.

***

### nonceStore

> **nonceStore**: [`SiwxNonceStore`](/packages/siwx-server/server/interfaces/SiwxNonceStore.md)

Defined in: [siwx-server/src/next.ts:59](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L59)

Durable single-use nonce store shared by every server instance (your Redis or database implementation;
`MemorySiwxNonceStore` in development and tests).

***

### policy?

> `optional` **policy?**: [`SiwxVerificationPolicy`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md)

Defined in: [siwx-server/src/next.ts:65](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L65)

Policy enforced by `POST /verify` (domain, URI, chains, timing). Set at least `expectedDomain`: without a policy
the message domain is not checked.

***

### sessionStore

> **sessionStore**: [`SiwxSessionStore`](/packages/siwx-server/server/interfaces/SiwxSessionStore.md)

Defined in: [siwx-server/src/next.ts:53](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L53)

Durable session store shared by every server instance (your Redis or database implementation;
`MemorySiwxSessionStore` in development and tests).

***

### ttlSeconds?

> `optional` **ttlSeconds?**: `number`

Defined in: [siwx-server/src/next.ts:83](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L83)

Longest session lifetime in seconds, used for the store record and the cookie `Max-Age`. Defaults to
`cookieOptions.maxAge`, then to 604800 (7 days). A session ends with the `expirationTime` of its message when that
comes first; `useSiwx` from `@tuwaio/siwx-react` sets it to 24 hours by default.

***

### verifyOptions?

> `optional` **verifyOptions?**: `Omit`\<[`ServerVerifyOptions`](/packages/siwx-server/server/interfaces/ServerVerifyOptions.md), `"policy"` \| `"usedNonces"`\>

Defined in: [siwx-server/src/next.ts:76](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L76)

Extra options of `verifySiwxPayload`, for example `publicClient` (a client, or a function of the chain number) for
smart contract wallets.
