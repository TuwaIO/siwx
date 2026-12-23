# CrossSiteRequestOptions

Defined in: [siwx-server/src/types.ts:46](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L46)

Options of [isCrossSiteRequest](/packages/siwx-server/server/functions/isCrossSiteRequest.md): which pages are yours, besides those on the host of the request.

## Properties

### policy?

> `optional` **policy?**: `Pick`\<[`SiwxVerificationPolicy`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md), `"expectedDomain"` \| `"expectedUri"`\>

Defined in: [siwx-server/src/types.ts:50](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L50)

The policy of your sign-in. Pages on its `expectedDomain` and on the origin of its `expectedUri` are yours.

***

### trustedOrigins?

> `optional` **trustedOrigins?**: `string`[]

Defined in: [siwx-server/src/types.ts:56](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L56)

Origins of other pages of yours, scheme and host.

#### Example

```ts
["https://admin.example.org"]
```
