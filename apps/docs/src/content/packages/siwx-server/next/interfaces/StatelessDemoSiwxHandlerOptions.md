# StatelessDemoSiwxHandlerOptions

Defined in: [siwx-server/src/next.ts:114](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L114)

Options of [createStatelessDemoSiwxHandler](/packages/siwx-server/next/functions/createStatelessDemoSiwxHandler.md).

## Properties

### cookieOptions?

> `optional` **cookieOptions?**: [`CookieOptions`](/packages/siwx-server/server/interfaces/CookieOptions.md)

Defined in: [siwx-server/src/next.ts:138](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L138)

Attributes of the session cookie. `maxAge` is replaced by the token TTL.

***

### demoLimits?

> `optional` **demoLimits?**: [`StatelessDemoLimits`](/packages/siwx-server/server/interfaces/StatelessDemoLimits.md)

Defined in: [siwx-server/src/next.ts:143](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L143)

Request limits (maximum body size of `POST /verify`).

***

### policy

> **policy**: [`SiwxHandlerPolicy`](/packages/siwx-server/next/interfaces/SiwxHandlerPolicy.md)

Defined in: [siwx-server/src/next.ts:125](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L125)

Policy enforced by `POST /verify`. `expectedDomain` is required; for the demo profile set `requireExpirationTime`
and a short `maxSessionLifetimeSeconds` too.

***

### signingSecret

> **signingSecret**: `string`

Defined in: [siwx-server/src/next.ts:119](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L119)

Server-only HMAC secret of at least 32 characters. Never expose it to the browser. Rotating it invalidates every
issued token.

***

### trustedOrigins?

> `optional` **trustedOrigins?**: `string`[]

Defined in: [siwx-server/src/next.ts:133](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L133)

Origins of other pages of yours that may sign in and out here, such as `https://admin.example.org`. A request that
opens or ends a session is refused with 403 when it comes from a page of another site (see `isCrossSiteRequest`):
the host of the request, `policy.expectedDomain` and the origin of `policy.expectedUri` are always yours, so this is
needed only when the pages are on a host none of them names.

***

### ttlSeconds?

> `optional` **ttlSeconds?**: `number`

Defined in: [siwx-server/src/next.ts:154](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L154)

Maximum token and cookie lifetime in seconds. Defaults to `cookieOptions.maxAge`, then to 1800 (30 minutes).
A session ends with the `expirationTime` of its message when that comes first.

***

### verifyOptions?

> `optional` **verifyOptions?**: `Omit`\<[`ServerVerifyOptions`](/packages/siwx-server/server/interfaces/ServerVerifyOptions.md), `"policy"`\>

Defined in: [siwx-server/src/next.ts:148](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L148)

Extra options of `verifySiwxPayload`, for example `publicClient` or `usedNonces`.
