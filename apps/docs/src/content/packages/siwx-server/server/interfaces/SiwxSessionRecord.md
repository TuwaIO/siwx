# SiwxSessionRecord

Defined in: [siwx-server/src/types.ts:113](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L113)

A session stored in a [SiwxSessionStore](/packages/siwx-server/server/interfaces/SiwxSessionStore.md).

## Properties

### createdAt

> **createdAt**: `number`

Defined in: [siwx-server/src/types.ts:121](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L121)

Timestamp in milliseconds when the session record was created.

***

### expiresAt

> **expiresAt**: `number`

Defined in: [siwx-server/src/types.ts:126](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L126)

Timestamp in milliseconds when the session record expires. Compared with the clock whenever the session is read, so
a store that keeps seconds has to convert it: a value in seconds has always expired.

***

### id

> **id**: `string`

Defined in: [siwx-server/src/types.ts:115](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L115)

Opaque, unguessable session ID. It is the value of the session cookie.

***

### session

> **session**: [`SiwxSession`](/packages/siwx-server/server/interfaces/SiwxSession.md)

Defined in: [siwx-server/src/types.ts:117](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L117)

The verified SIWX session data.

***

### subjectId?

> `optional` **subjectId?**: `string`

Defined in: [siwx-server/src/types.ts:119](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-server/src/types.ts#L119)

Optional ID of your own user record (for example a database user ID), set with `bindSubject`.
