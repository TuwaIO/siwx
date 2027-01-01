# parseMessage()

> **parseMessage**(`message`): [`SiwxMessageFields`](/packages/siwx-core/interfaces/SiwxMessageFields.md)

Defined in: [parseMessage.ts:71](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-core/src/parseMessage.ts#L71)

Parses a CAIP-122 message string back into its fields: the account as a CAIP-10 ID and the chain as a CAIP-2 ID, a
Solana cluster by its genesis hash.

Pure function. It reads a message only as [buildMessage](/packages/siwx-core/functions/buildMessage.md) writes it, to the letter, and so only as its standard
allows it: a server accepts what a wallet recognizes as a sign-in, and nothing else. The one difference it takes is
the chain of a Solana message on the line `Chain ID`, where a wallet puts it that writes the text itself
(`solana:signIn`). Whether a message may be accepted, by its time and your policy, is for [validateMessage](/packages/siwx-core/functions/validateMessage.md).

## Parameters

### message

`string`

The raw message string that was signed.

## Returns

[`SiwxMessageFields`](/packages/siwx-core/interfaces/SiwxMessageFields.md)

The fields found in the message.

## Throws

[SiwxParseError](/packages/siwx-core/classes/SiwxParseError.md) For any other text, the message of SIWX 0.x included: the packages of the client and of
the server are updated together.

## Example

```ts
const parsed = parseMessage(rawMessageString);
console.log(parsed.address); // "eip155:1:0xAb5..."
```
