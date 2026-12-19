# MemorySiwxNonceStore

Defined in: [siwx-server/src/server.ts:483](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/server.ts#L483)

Storage contract for single-use challenge nonces, used by `createSiwxApiHandler`. Implementations must be shared
by every server instance and `consume` must be atomic (for example Redis `GETDEL`).
[MemorySiwxNonceStore](/packages/siwx-server/server/classes/MemorySiwxNonceStore.md) is an in-memory implementation for development and tests.

## Implements

- [`SiwxNonceStore`](/packages/siwx-server/server/interfaces/SiwxNonceStore.md)

## Constructors

### Constructor

> **new MemorySiwxNonceStore**(`options?`): `MemorySiwxNonceStore`

Defined in: [siwx-server/src/server.ts:493](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/server.ts#L493)

#### Parameters

##### options?

Store options.

###### allowInProduction?

`boolean`

Allows the store when `NODE_ENV` is `production`.

###### maxEntries?

`number`

Maximum number of unconsumed nonces kept in memory (defaults to 10000).

#### Returns

`MemorySiwxNonceStore`

#### Throws

When `process.env.NODE_ENV` is `production` and `allowInProduction` is not `true`.

## Methods

### consume()

> **consume**(`input`): `Promise`\<`boolean`\>

Defined in: [siwx-server/src/server.ts:527](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/server.ts#L527)

Atomically removes a nonce, so that each nonce is accepted once.

#### Parameters

##### input

The nonce to consume.

###### nonce

`string`

The nonce string to consume.

#### Returns

`Promise`\<`boolean`\>

`true` if the nonce was issued, not expired and not consumed before; otherwise `false`.

#### Implementation of

[`SiwxNonceStore`](/packages/siwx-server/server/interfaces/SiwxNonceStore.md).[`consume`](/packages/siwx-server/server/interfaces/SiwxNonceStore.md#consume)

***

### issue()

> **issue**(`input`): `Promise`\<`void`\>

Defined in: [siwx-server/src/server.ts:510](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/server.ts#L510)

Stores a newly issued nonce.

#### Parameters

##### input

The nonce to store.

###### nonce

`string`

The nonce string.

###### ttlSeconds

`number`

Time-to-live in seconds. `createSiwxApiHandler` uses 300.

#### Returns

`Promise`\<`void`\>

A promise that resolves once the nonce is stored.

#### Implementation of

[`SiwxNonceStore`](/packages/siwx-server/server/interfaces/SiwxNonceStore.md).[`issue`](/packages/siwx-server/server/interfaces/SiwxNonceStore.md#issue)
