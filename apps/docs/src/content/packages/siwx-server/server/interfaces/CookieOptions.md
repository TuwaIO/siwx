# CookieOptions

Defined in: [siwx-server/src/types.ts:238](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L238)

Attributes of the session cookie, used by [createSessionCookie](/packages/siwx-server/server/functions/createSessionCookie.md), [createClearCookie](/packages/siwx-server/server/functions/createClearCookie.md) and the
`@tuwaio/siwx-server/next` handlers. The cookie is always `HttpOnly`.

## Properties

### domain?

> `optional` **domain?**: `string`

Defined in: [siwx-server/src/types.ts:258](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L258)

The cookie domain.

***

### maxAge?

> `optional` **maxAge?**: `number`

Defined in: [siwx-server/src/types.ts:249](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L249)

`Max-Age` in seconds. [createSessionCookie](/packages/siwx-server/server/functions/createSessionCookie.md) defaults to 604800 (7 days). The handlers use their
`ttlSeconds` instead, and fall back to this value when `ttlSeconds` is not set.

#### Default

```ts
604800
```

***

### name?

> `optional` **name?**: `string`

Defined in: [siwx-server/src/types.ts:243](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L243)

The name of the cookie.

#### Default

```ts
"siwx-session-v2"
```

***

### path?

> `optional` **path?**: `string`

Defined in: [siwx-server/src/types.ts:254](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L254)

The cookie path.

#### Default

```ts
"/"
```

***

### sameSite?

> `optional` **sameSite?**: `"Strict"` \| `"Lax"` \| `"None"`

Defined in: [siwx-server/src/types.ts:268](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L268)

The SameSite policy.

#### Default

```ts
"Strict"
```

***

### secure?

> `optional` **secure?**: `boolean`

Defined in: [siwx-server/src/types.ts:263](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L263)

Whether to set the Secure flag.

#### Default

```ts
true
```
