# isCrossSiteRequest()

> **isCrossSiteRequest**(`request`, `options?`): `boolean`

Defined in: [siwx-server/src/crossSite.ts:44](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/crossSite.ts#L44)

Tells whether a page of another site made the browser send this request. Ask it in your own route handlers before a
request opens or ends a session: a browser sends a form of any site to yours and keeps the cookie of the answer,
`SameSite=Strict` included, so without this check another site can sign your visitor in as a wallet of its owner.
`createSiwxApiHandler` and `createStatelessDemoSiwxHandler` ask it themselves.

It reads the headers a browser sets and no page can change: a request is of your app when `Sec-Fetch-Site` is
`same-origin`, or when `Origin` names the host of the request (its URL, `Host` or `X-Forwarded-Host`), an
`expectedDomain`, the origin of an `expectedUri` or one of `trustedOrigins`. A request with neither header comes from
a server, a script or a native app, not from a page, and is not of another site.

## Parameters

### request

`Pick`\<`Request`, `"url"` \| `"headers"`\>

The incoming request; its URL and headers are read, its body is not.

### options?

[`CrossSiteRequestOptions`](/packages/siwx-server/server/interfaces/CrossSiteRequestOptions.md) = `{}`

The pages of your app beyond the host of the request.

## Returns

`boolean`

`true` when the request came from a page of another site and has to be refused.

## Example

```ts
const policy = { expectedDomain: 'app.tuwa.io' };

if (isCrossSiteRequest(request, { policy })) {
  return Response.json({ error: 'Request from another site' }, { status: 403 });
}
```
