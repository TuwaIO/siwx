# CookieOptions

Defined in: [siwx-server/src/types.ts:222](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L222)

Attributes of the session cookie, used by [createSessionCookie](/packages/siwx-server/server/functions/createSessionCookie.md), [createClearCookie](/packages/siwx-server/server/functions/createClearCookie.md) and the
`@tuwaio/siwx-server/next` handlers. The cookie is always `HttpOnly`.

## Properties

### domain?

> `optional` **domain?**: `string`

Defined in: [siwx-server/src/types.ts:242](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L242)

The cookie domain.

***

### maxAge?

> `optional` **maxAge?**: `number`

Defined in: [siwx-server/src/types.ts:233](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L233)

`Max-Age` in seconds. [createSessionCookie](/packages/siwx-server/server/functions/createSessionCookie.md) defaults to 604800 (7 days). The handlers use their
`ttlSeconds` instead, and fall back to this value when `ttlSeconds` is not set.

#### Default

```ts
604800
```

***

### name?

> `optional` **name?**: `string`

Defined in: [siwx-server/src/types.ts:227](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L227)

The name of the cookie.

#### Default

```ts
"siwx-session-v2"
```

***

### path?

> `optional` **path?**: `string`

Defined in: [siwx-server/src/types.ts:238](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L238)

The cookie path.

#### Default

```ts
"/"
```

***

### sameSite?

> `optional` **sameSite?**: `"Strict"` \| `"Lax"` \| `"None"`

Defined in: [siwx-server/src/types.ts:252](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L252)

The SameSite policy.

#### Default

```ts
"Strict"
```

***

### secure?

> `optional` **secure?**: `boolean`

Defined in: [siwx-server/src/types.ts:247](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L247)

Whether to set the Secure flag.

#### Default

```ts
true
```
