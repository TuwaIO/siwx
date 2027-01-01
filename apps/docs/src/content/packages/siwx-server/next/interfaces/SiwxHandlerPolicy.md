# SiwxHandlerPolicy

Defined in: [siwx-server/src/next.ts:47](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L47)

Policy of the route handlers: a `SiwxVerificationPolicy` of `@tuwaio/siwx-core` that names the domain of your pages.

## Extends

- [`SiwxVerificationPolicy`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md)

## Properties

### allowedChainIds?

> `optional` **allowedChainIds?**: `string`[]

Defined in: [siwx-core/src/types.ts:142](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L142)

Allowed CAIP-2 chain IDs. The message `chainId` must equal one of them exactly (bare references such as `"1"`
never match), except that a Solana cluster matches under its name and its genesis-hash chain ID (`solana:devnet`
allows `solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1`, see `isChainIdAllowed`). Without the field every chain is allowed,
with an empty array none.

#### Example

```ts
["eip155:1", "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp"]
```

#### Inherited from

[`SiwxVerificationPolicy`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md).[`allowedChainIds`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md#allowedchainids)

***

### clockSkewSeconds?

> `optional` **clockSkewSeconds?**: `number`

Defined in: [siwx-core/src/types.ts:167](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L167)

Allowed clock difference between signer and verifier, in seconds. Applied to `issuedAt`, `notBefore` and
`expirationTime` checks.

#### Default

```ts
60
```

#### Inherited from

[`SiwxVerificationPolicy`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md).[`clockSkewSeconds`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md#clockskewseconds)

***

### enforceNotBefore?

> `optional` **enforceNotBefore?**: `boolean`

Defined in: [siwx-core/src/types.ts:173](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L173)

Rejects messages whose `notBefore` is still in the future (beyond `clockSkewSeconds`).

#### Default

```ts
true
```

#### Inherited from

[`SiwxVerificationPolicy`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md).[`enforceNotBefore`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md#enforcenotbefore)

***

### expectedDomain

> **expectedDomain**: `string` \| `string`[]

Defined in: [siwx-server/src/next.ts:54](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/next.ts#L54)

The domain of the pages that sign in here, one or several: the host with its port, as `location.host` gives it on
the page. The handler accepts a message signed for these domains only, and is not created without one.

#### Examples

```ts
"app.example.com"
```

```ts
["app.example.com", "localhost:3000"]
```

#### Overrides

[`SiwxVerificationPolicy`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md).[`expectedDomain`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md#expecteddomain)

***

### expectedUri?

> `optional` **expectedUri?**: `string` \| `string`[]

Defined in: [siwx-core/src/types.ts:133](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L133)

Accepted value(s) of the message `uri`. A message URI matches an expected URI when it is equal to it,
starts with it followed by `/`, or has the same origin (scheme, host and port).

#### Example

```ts
"https://tuwa.io"
```

#### Inherited from

[`SiwxVerificationPolicy`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md).[`expectedUri`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md#expecteduri)

***

### maxIssuedAtAgeSeconds?

> `optional` **maxIssuedAtAgeSeconds?**: `number`

Defined in: [siwx-core/src/types.ts:154](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L154)

Maximum age of the message `issuedAt`, in seconds (plus `clockSkewSeconds`). Rejects stale messages.
There is no default: when omitted, the age is not checked.

#### Inherited from

[`SiwxVerificationPolicy`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md).[`maxIssuedAtAgeSeconds`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md#maxissuedatageseconds)

***

### maxSessionLifetimeSeconds?

> `optional` **maxSessionLifetimeSeconds?**: `number`

Defined in: [siwx-core/src/types.ts:160](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L160)

Maximum signed session lifetime (`expirationTime - issuedAt`), in seconds. Checked only when the message
has an `expirationTime`.

#### Inherited from

[`SiwxVerificationPolicy`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md).[`maxSessionLifetimeSeconds`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md#maxsessionlifetimeseconds)

***

### requireExpirationTime?

> `optional` **requireExpirationTime?**: `boolean`

Defined in: [siwx-core/src/types.ts:148](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L148)

Rejects messages without an `expirationTime`. Recommended for the stateless demo profile of
`@tuwaio/siwx-server`.

#### Inherited from

[`SiwxVerificationPolicy`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md).[`requireExpirationTime`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md#requireexpirationtime)
