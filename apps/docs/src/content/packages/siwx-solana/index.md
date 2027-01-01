# @tuwaio/siwx-solana

`@tuwaio/siwx-solana` is the Solana Layer 2 (L2) package of **SIWX** (Sign-In With X), the authentication project of TUWA Stage 1 ("Core Auth & Primitives", next to Orbit Utils). Built on **`@tuwaio/siwx-core`** and **`@solana/kit`**, it signs CAIP-122 messages with Solana wallets and verifies `solana` ed25519 signatures with the native Web Crypto API. It does not use the legacy `@solana/web3.js` or `gill`.

---

## 🏛️ Core Capabilities

- **Signing:** `createSolanaSiwxSigner` turns a Wallet Standard wallet and account (typed with `@wallet-standard/base`), an `@solana/kit` message signer, a legacy adapter or `useWallet()` of `@solana/wallet-adapter` (v1 or v3) into the `(message) => signature` function that `useSiwx` from [`@tuwaio/siwx-react`](https://siwx.docs.tuwa.io/packages/siwx-react) expects. Signatures are returned as base58 strings. It signs with the message signer shared with Satellite Connect, `createSolanaMessageSigner` of [`@tuwaio/orbit-solana`](https://orbit.docs.tuwa.io/packages/orbit-solana).
- **Off-chain messages and hardware wallets:** the wallet signs either the UTF-8 bytes of the message (`solana:signMessage`) or its [version 1 off-chain message](https://github.com/solana-foundation/SRFCs/discussions/3) (`solana:signOffchainMessage`), which hardware wallets can show and sign. By default the signer picks the off-chain message when the account supports it but not `solana:signMessage`; `messageFormat` forces one or the other.
- **Verification:** `verifyEd25519` accepts a `{ message, signature }` payload (base58 strings or bytes) or the output of the Wallet Standard `solana:signIn` feature, signed as the message itself or as its version 1 off-chain message. It requires a `solana` chain and a 64-byte signature, validates the message (format, expiration, `notBefore` and an `issuedAt` in the future) and the address, and checks the signature with `crypto.subtle`. It runs locally, without RPC calls, and returns `{ success, data, error }` instead of throwing.
- **Runtimes:** any runtime whose Web Crypto API supports Ed25519, such as Node.js 22+ and current browsers. No native modules or polyfills.

---

## 💾 Installation

```bash
pnpm add @tuwaio/siwx-solana @tuwaio/siwx-core @tuwaio/orbit-core @tuwaio/orbit-solana @solana/kit @wallet-standard/base
```

> [!IMPORTANT]
> `@tuwaio/siwx-core` (^1.0.0), `@tuwaio/orbit-core` (^1.0.0), `@tuwaio/orbit-solana` (^1.0.0), `@solana/kit` (6.x, 7.x or 8.x) and `@wallet-standard/base` (1.x, from 1.1.0) are peer dependencies and must be installed alongside `@tuwaio/siwx-solana`. The signer comes from `@tuwaio/orbit-solana/signer`, which loads only `@solana/kit`, so the server verification of `@tuwaio/siwx-server` needs no Wallet Standard runtime.

---

## 🚀 Usage

### Signing with a Wallet Standard wallet

```typescript
import { createSolanaSiwxSigner } from '@tuwaio/siwx-solana';
import type { Wallet, WalletAccount } from '@wallet-standard/base';

declare const wallet: Wallet; // a wallet with the `solana:signMessage` feature
declare const account: WalletAccount; // the connected account, one of `wallet.accounts`
declare const message: string;

const signer = createSolanaSiwxSigner({ wallet, account });

// Opens the wallet prompt. Rejects with "[SIWX-SOLANA] Signing failed: …" (original error in `cause`).
const signature = await signer(message); // base58
```

Pass the Wallet Standard `Wallet` and `WalletAccount` objects. The UI handles of `@wallet-standard/ui` (`UiWallet`, `UiWalletAccount`) only list feature names and cannot sign.

### Signing with other signers

```typescript
import type { MessageModifyingSigner } from '@solana/kit';
import { createSolanaSiwxSigner } from '@tuwaio/siwx-solana';

declare const kitSigner: MessageModifyingSigner; // an @solana/kit message signer
declare const walletAdapter: { signMessage(message: Uint8Array): Promise<Uint8Array> }; // legacy wallet adapter

const signWithKit = createSolanaSiwxSigner(kitSigner);
const signWithAdapter = createSolanaSiwxSigner(walletAdapter);
```

The signer uses the first capability it finds: `modifyAndSignMessages` (an `@solana/kit` `MessageModifyingSigner`), the `solana:signMessage` feature of `wallet.features`, a `signMessages` method, or a legacy `signMessage` method (on the wallet, its `adapter`, the account or the target itself, so `useWallet()` of `@solana/wallet-adapter` v1 and v3 can be passed as is).

### Off-chain messages (hardware wallets)

```typescript
import { createSolanaSiwxSigner } from '@tuwaio/siwx-solana';
import type { Wallet, WalletAccount } from '@wallet-standard/base';

declare const wallet: Wallet; // a wallet with the `solana:signOffchainMessage` feature
declare const account: WalletAccount;
declare const message: string;

// 'auto' (default): the off-chain message when the account has `solana:signOffchainMessage` but not
// `solana:signMessage`. 'offchainMessage' always signs it, 'message' never does.
const signer = createSolanaSiwxSigner({ wallet, account }, { messageFormat: 'offchainMessage' });
const signature = await signer(message); // base58; verifyEd25519 and @tuwaio/siwx-server accept it as is
```

The wallet signs the [version 1 off-chain message](https://github.com/solana-foundation/SRFCs/discussions/3) of the text with the account as its only signer. When the wallet returns the bytes it signed, the signer checks that they are that envelope and rejects otherwise. The signature is sent to the server like any other: the envelope is fully determined by the text and the address, so no server option is needed. A `signOffchainMessage(message)` method, as on `useWallet()` of `@solana/wallet-adapter` v3, works too.

### Verifying a signature

```typescript
import { verifyEd25519 } from '@tuwaio/siwx-solana';

declare const message: string;
declare const signature: string; // base58, as returned by createSolanaSiwxSigner

const result = await verifyEd25519({ message, signature });

if (result.success) {
  console.log(result.data?.address); // "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp:…"
} else {
  console.error(result.error);
}
```

The output of the Wallet Standard `solana:signIn` feature can be passed as-is (or as `{ output }`). There the wallet writes the message itself, so give the feature every field SIWX reads: `domain`, `uri`, `version: '1'`, `chainId` (a cluster name such as `mainnet`), `nonce` and `issuedAt`. The signature may cover the message itself or its version 1 off-chain message; signed message bytes that are such an envelope are decoded, and its only signer must be the address of the message.

`verifyEd25519` does not check the domain, URI, nonce or other policy rules. On a server, use [`@tuwaio/siwx-server`](https://siwx.docs.tuwa.io/packages/siwx-server), which adds the policy and single-use nonces, or run `validatePolicy` from `@tuwaio/siwx-core` yourself.

---

## 📚 API Reference

Every public export, with signatures and types generated from the source, is documented at **[siwx.docs.tuwa.io/packages/siwx-solana](https://siwx.docs.tuwa.io/packages/siwx-solana)**. An export that is not listed there is internal to the TUWA packages and can change in a minor version.

## 📄 License

Licensed under the **Apache-2.0 License**. See the [LICENSE](https://github.com/TuwaIO/siwx/blob/main/packages/siwx-solana/LICENSE) file for details.

## Interfaces

- [SolanaLegacyMessageSigner](/packages/siwx-solana/interfaces/SolanaLegacyMessageSigner.md)
- [SolanaSignInAccount](/packages/siwx-solana/interfaces/SolanaSignInAccount.md)
- [SolanaSignInOutput](/packages/siwx-solana/interfaces/SolanaSignInOutput.md)
- [SolanaSiwxSignerOptions](/packages/siwx-solana/interfaces/SolanaSiwxSignerOptions.md)
- [SolanaWalletStandardSignerTarget](/packages/siwx-solana/interfaces/SolanaWalletStandardSignerTarget.md)

## Type Aliases

- [SolanaSiwxMessageFormat](/packages/siwx-solana/type-aliases/SolanaSiwxMessageFormat.md)
- [SolanaSiwxSignerTarget](/packages/siwx-solana/type-aliases/SolanaSiwxSignerTarget.md)
- [SolanaVerifyPayload](/packages/siwx-solana/type-aliases/SolanaVerifyPayload.md)
- [SolanaWalletAdapterSignerTarget](/packages/siwx-solana/type-aliases/SolanaWalletAdapterSignerTarget.md)

## Functions

- [createSolanaSiwxSigner](/packages/siwx-solana/functions/createSolanaSiwxSigner.md)
- [verifyEd25519](/packages/siwx-solana/functions/verifyEd25519.md)
