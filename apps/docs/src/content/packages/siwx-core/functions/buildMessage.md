# buildMessage()

> **buildMessage**(`fields`): `string`

Defined in: [buildMessage.ts:125](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/buildMessage.ts#L125)

Formats CAIP-122 message fields into the plain-text message that the wallet signs. Optional fields are omitted when
empty.

The message keeps to the letter of the standard wallets read, so that each of them recognizes the sign-in and compares
its domain with the page, and the strict ones, which show no request for a text that leaves the standard, take it too.

- For an EVM account it is that of EIP-4361 (Sign-In with Ethereum): `… sign in with your Ethereum account:`, the plain
  address, the number of the chain. Give the address in its EIP-55 form, as `getAddress` of `viem` returns it: it is
  written as given, and in other letters a wallet shows an ordinary message instead of a sign-in. Give the chain the
  wallet is on: some wallets show no request for another one.
- For a Solana account it is that of Sign-In with Solana: `… sign in with your Solana account:`, the plain address, and
  always a statement, because some wallets show no request without one: `Sign in to prove that you own this account.`
  where you give none. The chain is the first of the resources, as its CAIP-2 chain ID, and not on a line `Chain ID`: a
  wallet compares that line with the network selected in it, which an app cannot ask for, and shows no request when
  they differ. So the sign-in works whatever network the wallet is on.

Pure function. It throws for what the message cannot hold: a required field that is empty, a line break, an `address`
that is not a CAIP-10 account ID on the chain of `chainId`, and whatever the standard does not allow, such as a
`statement` that is not ASCII. Whether a message may be accepted, by its time and your policy, is for
[validateMessage](/packages/siwx-core/functions/validateMessage.md), which verifiers run.

## Parameters

### fields

[`SiwxMessageFields`](/packages/siwx-core/interfaces/SiwxMessageFields.md)

The message fields to format.

## Returns

`string`

The message lines joined with `\n`, ready to be signed and parseable by [parseMessage](/packages/siwx-core/functions/parseMessage.md).

## Throws

[SiwxValidationError](/packages/siwx-core/classes/SiwxValidationError.md) When the message cannot hold a field. Its `errors` name every such field, and the
character that is not allowed.

## Example

```ts
const message = buildMessage({
  domain: 'app.tuwa.io',
  address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
  uri: 'https://app.tuwa.io',
  version: '1',
  chainId: 'eip155:1',
  nonce: generateNonce(),
  issuedAt: new Date().toISOString(),
  statement: 'Sign in to TUWA.',
});
```
