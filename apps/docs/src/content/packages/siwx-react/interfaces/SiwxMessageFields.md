# SiwxMessageFields

Defined in: [siwx-core/src/types.ts:35](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L35)

Fields of a CAIP-122 sign-in message. They are the input of `buildMessage` and the output of
`parseMessage`; `validateMessage` checks their format.

## Properties

### address

> **address**: `string`

Defined in: [siwx-core/src/types.ts:47](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L47)

CAIP-10 account ID of the signer: `{namespace}:{chainReference}:{address}`. An EVM address is given in its EIP-55
form, as `getAddress` of `viem` returns it.

#### Example

```ts
"eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B"
```

***

### chainId

> **chainId**: `` `solana:${string}` `` \| `` `eip155:${string}` ``

Defined in: [siwx-core/src/types.ts:72](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L72)

CAIP-2 chain ID the session is bound to.

#### Example

```ts
"eip155:1"
```

***

### domain

> **domain**: `string`

Defined in: [siwx-core/src/types.ts:40](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L40)

RFC 3986 authority (host and optional port) requesting the sign-in, without a scheme.

#### Example

```ts
"app.tuwa.io"
```

***

### expirationTime?

> `optional` **expirationTime?**: `string`

Defined in: [siwx-core/src/types.ts:90](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L90)

Optional ISO 8601 date-time after which the signed message is no longer valid.

***

### issuedAt

> **issuedAt**: `string`

Defined in: [siwx-core/src/types.ts:85](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L85)

ISO 8601 date-time when the message was created.

#### Example

```ts
"2026-08-06T08:00:00.000Z"
```

***

### nonce

> **nonce**: `string`

Defined in: [siwx-core/src/types.ts:79](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L79)

Random value that binds the signature to one sign-in attempt and prevents replay. `validateMessage`
requires at least 8 alphanumeric characters; `generateNonce` returns 32 hex characters.

#### Example

```ts
"a4f3b2c1d0e5f6789abc0123456789ab"
```

***

### notBefore?

> `optional` **notBefore?**: `string`

Defined in: [siwx-core/src/types.ts:96](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L96)

Optional ISO 8601 date-time before which the signed message is not yet valid. `validateMessage` rejects the
message until then.

***

### requestId?

> `optional` **requestId?**: `string`

Defined in: [siwx-core/src/types.ts:102](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L102)

Optional system-specific identifier of the request. Other characters than those of a part of a URI path are
percent-encoded.

***

### resources?

> `optional` **resources?**: `string`[]

Defined in: [siwx-core/src/types.ts:108](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L108)

Optional list of URIs the user wishes to have resolved as part of the sign-in. In the text of a Solana message the
chain stands before them.

***

### statement?

> `optional` **statement?**: `string`

Defined in: [siwx-core/src/types.ts:54](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L54)

Optional human-readable statement shown to the user, on a single line. ASCII only: letters, digits, spaces and
`-._~:/?#[]@!$&'()*+,;=`. The message of a Solana account always has one, because some wallets show no request
without it: where the field is empty, `buildMessage` writes `Sign in to prove that you own this account.`

***

### uri

> **uri**: `string`

Defined in: [siwx-core/src/types.ts:61](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L61)

RFC 3986 URI of the resource that is the subject of the sign-in. `validateMessage` requires an
`http://` or `https://` URI.

#### Example

```ts
"https://app.tuwa.io"
```

***

### version

> **version**: `"1"`

Defined in: [siwx-core/src/types.ts:66](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L66)

Version of the CAIP-122 message format. Always `"1"`.
