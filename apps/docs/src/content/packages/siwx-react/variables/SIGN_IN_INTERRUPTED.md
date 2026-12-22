# SIGN\_IN\_INTERRUPTED

> `const` **SIGN\_IN\_INTERRUPTED**: `"The sign-in was interrupted by a sign-out or a newer sign-in."` = `'The sign-in was interrupted by a sign-out or a newer sign-in.'`

Defined in: [siwx-react/src/hooks.ts:16](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-react/src/hooks.ts#L16)

The error `onError` gets when a sign-out, a `reset()` of the store or a newer `signIn` interrupted the sign-in. Compare
with it to stay silent: the user has done something else, and nothing has gone wrong.
