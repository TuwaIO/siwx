# CookieOptions

Defined in: [siwx-server/src/types.ts:218](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L218)

Attributes of the session cookie, used by [createSessionCookie](/packages/siwx-server/server/functions/createSessionCookie.md), [createClearCookie](/packages/siwx-server/server/functions/createClearCookie.md) and the
`@tuwaio/siwx-server/next` handlers. The cookie is always `HttpOnly`.

## Properties

### domain?

> `optional` **domain?**: `string`

Defined in: [siwx-server/src/types.ts:238](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L238)

The cookie domain.

***

### maxAge?

> `optional` **maxAge?**: `number`

Defined in: [siwx-server/src/types.ts:229](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L229)

`Max-Age` in seconds. [createSessionCookie](/packages/siwx-server/server/functions/createSessionCookie.md) defaults to 604800 (7 days). The handlers use their
`ttlSeconds` instead, and fall back to this value when `ttlSeconds` is not set.

#### Default

```ts
604800
```

***

### name?

> `optional` **name?**: `string`

Defined in: [siwx-server/src/types.ts:223](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L223)

The name of the cookie.

#### Default

```ts
"siwx-session-v2"
```

***

### path?

> `optional` **path?**: `string`

Defined in: [siwx-server/src/types.ts:234](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L234)

The cookie path.

#### Default

```ts
"/"
```

***

### sameSite?

> `optional` **sameSite?**: `"Strict"` \| `"Lax"` \| `"None"`

Defined in: [siwx-server/src/types.ts:248](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L248)

The SameSite policy.

#### Default

```ts
"Strict"
```

***

### secure?

> `optional` **secure?**: `boolean`

Defined in: [siwx-server/src/types.ts:243](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L243)

Whether to set the Secure flag.

#### Default

```ts
true
```
