# signStatelessDemoSession()

> **signStatelessDemoSession**(`session`, `secret`, `ttlSeconds?`): `Promise`\<`string`\>

Defined in: [siwx-server/src/server.ts:125](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/server.ts#L125)

Creates a stateless demo session token: the session as base64url JSON ([StatelessDemoTokenPayload](/packages/siwx-server/server/interfaces/StatelessDemoTokenPayload.md)) plus
an HMAC-SHA256 signature (Web Crypto). The token is signed, not encrypted, and cannot be revoked before it
expires.

## Parameters

### session

[`SiwxSession`](/packages/siwx-server/server/interfaces/SiwxSession.md)

The verified session to sign.

### secret

`string`

Server-only signing secret of at least 32 characters.

### ttlSeconds?

`number` = `1800`

Maximum token lifetime in seconds. When `session.expirationTime` is set, the token expires at
the earlier of `session.expirationTime` and `now + ttlSeconds`.

## Returns

`Promise`\<`string`\>

The token, formatted as `{payload}.{signature}`.

## Throws

If `secret` is shorter than 32 characters.
