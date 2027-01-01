# SiwxStatus

> **SiwxStatus** = `"idle"` \| `"building"` \| `"signing"` \| `"verifying"` \| `"authenticated"` \| `"error"`

Defined in: [siwx-core/src/types.ts:29](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/types.ts#L29)

Lifecycle status of a client-side sign-in.

`@tuwaio/siwx-react` moves through `idle` → `building` (nonce and message) → `signing` (wallet prompt) →
`verifying` (backend) → `authenticated` or `error`.
