# StatelessDemoLimits

Defined in: [siwx-server/src/types.ts:219](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L219)

Request limits of `createStatelessDemoSiwxHandler`. Only the body size is limited; rate limiting is not part of
SIWX.

## Properties

### maxTransactionPayloadBytes?

> `optional` **maxTransactionPayloadBytes?**: `number`

Defined in: [siwx-server/src/types.ts:225](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L225)

Maximum body size of `POST /verify`. Larger requests are rejected with HTTP 413. The durable handler always
uses 65536.

#### Default

```ts
65536 (64 KB)
```

***

### maxUsedNonces?

> `optional` **maxUsedNonces?**: `number`

Defined in: [siwx-server/src/types.ts:231](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L231)

Maximum number of active consumed nonces tracked in memory during the 300-second nonce window. Once full,
further verifications fail closed until older entries expire so replay tracking cannot grow without bound.

#### Default

```ts
10000
```
