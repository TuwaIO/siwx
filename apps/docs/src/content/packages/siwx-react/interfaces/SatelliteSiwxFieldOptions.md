# SatelliteSiwxFieldOptions

Defined in: [siwx-react/src/satelliteHelpers.ts:39](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-react/src/satelliteHelpers.ts#L39)

Options of [getSatelliteSiwxFields](/packages/siwx-react/functions/getSatelliteSiwxFields.md). The values are copied into the CAIP-122 fields.

## Properties

### domain?

> `optional` **domain?**: `string`

Defined in: [siwx-react/src/satelliteHelpers.ts:41](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-react/src/satelliteHelpers.ts#L41)

Message `domain`. Defaults to `window.location.host` (empty string outside the browser).

***

### expirationSeconds?

> `optional` **expirationSeconds?**: `number`

Defined in: [siwx-react/src/satelliteHelpers.ts:55](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-react/src/satelliteHelpers.ts#L55)

Lifetime of the message, in seconds from now, used when `expirationTime` is omitted.

#### Default

```ts
86400 (24 hours)
```

***

### expirationTime?

> `optional` **expirationTime?**: `string`

Defined in: [siwx-react/src/satelliteHelpers.ts:50](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-react/src/satelliteHelpers.ts#L50)

Explicit ISO 8601 `expirationTime`. Takes precedence over `expirationSeconds`.

***

### notBefore?

> `optional` **notBefore?**: `string`

Defined in: [siwx-react/src/satelliteHelpers.ts:57](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-react/src/satelliteHelpers.ts#L57)

ISO 8601 `notBefore`.

***

### requestId?

> `optional` **requestId?**: `string`

Defined in: [siwx-react/src/satelliteHelpers.ts:59](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-react/src/satelliteHelpers.ts#L59)

Message `requestId`.

***

### resources?

> `optional` **resources?**: `string`[]

Defined in: [siwx-react/src/satelliteHelpers.ts:61](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-react/src/satelliteHelpers.ts#L61)

Message `resources`.

***

### statement?

> `optional` **statement?**: `string`

Defined in: [siwx-react/src/satelliteHelpers.ts:48](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-react/src/satelliteHelpers.ts#L48)

Human-readable statement shown in the wallet, ASCII only. A Solana message has one of the package where you give
none (see `buildMessage` of `@tuwaio/siwx-core`).

***

### uri?

> `optional` **uri?**: `string`

Defined in: [siwx-react/src/satelliteHelpers.ts:43](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-react/src/satelliteHelpers.ts#L43)

Message `uri`. Defaults to `window.location.origin`, the site without the open page (empty string outside the browser).
