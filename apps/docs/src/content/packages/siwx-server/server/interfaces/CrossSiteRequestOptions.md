# CrossSiteRequestOptions

Defined in: [siwx-server/src/types.ts:43](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L43)

Options of [isCrossSiteRequest](/packages/siwx-server/server/functions/isCrossSiteRequest.md): which pages are yours, besides those on the host of the request.

## Properties

### policy?

> `optional` **policy?**: `Pick`\<[`SiwxVerificationPolicy`](/packages/siwx-server/server/interfaces/SiwxVerificationPolicy.md), `"expectedDomain"` \| `"expectedUri"`\>

Defined in: [siwx-server/src/types.ts:47](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L47)

The policy of your sign-in. Pages on its `expectedDomain` and on the origin of its `expectedUri` are yours.

***

### trustedOrigins?

> `optional` **trustedOrigins?**: `string`[]

Defined in: [siwx-server/src/types.ts:53](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L53)

Origins of other pages of yours, scheme and host.

#### Example

```ts
["https://admin.example.org"]
```
