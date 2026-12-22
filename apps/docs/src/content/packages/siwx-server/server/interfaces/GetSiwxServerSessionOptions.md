# GetSiwxServerSessionOptions

Defined in: [siwx-server/src/types.ts:258](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L258)

Options of [getSiwxServerSession](/packages/siwx-server/server/functions/getSiwxServerSession.md).

## Properties

### cookieName?

> `optional` **cookieName?**: `string`

Defined in: [siwx-server/src/types.ts:280](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L280)

The name of the cookie.

#### Default

```ts
"siwx-session-v2"
```

***

### cookieSource

> **cookieSource**: `string` \| `Request` \| `Headers` \| \{ `get`(`name`): `string` \| \{ `value`: `string`; \} \| `null` \| `undefined`; \} \| `null` \| `undefined`

Defined in: [siwx-server/src/types.ts:268](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L268)

Where to read the session cookie from:
- a `Cookie` header string (`"siwx-session-v2=…; other=…"`) or the bare cookie value;
- a Web API `Request`;
- the Next.js cookie store (`await cookies()`) or any object with `get(name)` returning `{ value }` or a string;
- a Web API `Headers` object.

`null` and `undefined` resolve to no session.

***

### policy?

> `optional` **policy?**: [`SiwxVerificationPolicy`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md)

Defined in: [siwx-server/src/types.ts:300](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L300)

Policy checked against the stored session. Only a subset applies: `expectedDomain`, `allowedChainIds` (exact
match, except that a Solana cluster matches under its name and its genesis-hash chain ID, so sessions signed for
`solana:devnet` stay valid) and, for durable sessions, `requireExpirationTime`; for demo tokens, expiry with
`clockSkewSeconds`.

***

### sessionStore?

> `optional` **sessionStore?**: [`SiwxSessionStore`](/packages/siwx-server/server/interfaces/SiwxSessionStore.md)

Defined in: [siwx-server/src/types.ts:286](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L286)

Store of the durable profile. The cookie value is looked up with `sessionStore.get`. Takes precedence over
`signingSecret`.

***

### signingSecret?

> `optional` **signingSecret?**: `string`

Defined in: [siwx-server/src/types.ts:292](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L292)

HMAC secret of the stateless demo profile. The cookie value is verified with
[verifyStatelessDemoSession](/packages/siwx-server/server/functions/verifyStatelessDemoSession.md).
