# Changelog

## [1.0.0](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.8.4...siwx-server-v1.0.0) (2027-01-01)


### Features

* **siwx-core:** write the message of an EVM account exactly as EIP-4361 has it ([b6084fa](https://github.com/TuwaIO/siwx/commit/b6084faf83151b29711e9af1b2e946031e5d036b))
* **siwx-react:** tell an interrupted sign-in with SIGN_IN_INTERRUPTED ([b6084fa](https://github.com/TuwaIO/siwx/commit/b6084faf83151b29711e9af1b2e946031e5d036b))
* **siwx-server:** end a session with the expirationTime of its message ([b6084fa](https://github.com/TuwaIO/siwx/commit/b6084faf83151b29711e9af1b2e946031e5d036b))
* **siwx-server:** require policy.expectedDomain, and allow no chain when allowedChainIds is empty ([b6084fa](https://github.com/TuwaIO/siwx/commit/b6084faf83151b29711e9af1b2e946031e5d036b))
* **siwx-server:** trustedOrigins and isCrossSiteRequest, for pages on another host ([b6084fa](https://github.com/TuwaIO/siwx/commit/b6084faf83151b29711e9af1b2e946031e5d036b))


### Bug Fixes

* **siwx-core:** keep a statement that looks like a field ([b6084fa](https://github.com/TuwaIO/siwx/commit/b6084faf83151b29711e9af1b2e946031e5d036b))
* **siwx-core:** the exports that nothing used are gone ([b6084fa](https://github.com/TuwaIO/siwx/commit/b6084faf83151b29711e9af1b2e946031e5d036b))
* **siwx-react:** do not let a slow sign-in overwrite a later sign-out ([b6084fa](https://github.com/TuwaIO/siwx/commit/b6084faf83151b29711e9af1b2e946031e5d036b))
* **siwx-react:** keep no record in the browser while nobody is signed in ([b6084fa](https://github.com/TuwaIO/siwx/commit/b6084faf83151b29711e9af1b2e946031e5d036b))
* **siwx-react:** sign in and out when browser storage is full ([b6084fa](https://github.com/TuwaIO/siwx/commit/b6084faf83151b29711e9af1b2e946031e5d036b))
* **siwx-react:** sign in to the site, not to the open page ([b6084fa](https://github.com/TuwaIO/siwx/commit/b6084faf83151b29711e9af1b2e946031e5d036b))
* **siwx-react:** the saved session stays while a wallet is asked for another sign-in ([b6084fa](https://github.com/TuwaIO/siwx/commit/b6084faf83151b29711e9af1b2e946031e5d036b))
* **siwx-server:** revoke the previous session when the user signs in again ([b6084fa](https://github.com/TuwaIO/siwx/commit/b6084faf83151b29711e9af1b2e946031e5d036b))
* **siwx-server:** say why a production build stops on the stores in memory ([b6084fa](https://github.com/TuwaIO/siwx/commit/b6084faf83151b29711e9af1b2e946031e5d036b))
* **siwx-server:** the limit of a request body is maxBodyBytes ([b6084fa](https://github.com/TuwaIO/siwx/commit/b6084faf83151b29711e9af1b2e946031e5d036b))
* **siwx-server:** use the current policy whenever a session is read ([b6084fa](https://github.com/TuwaIO/siwx/commit/b6084faf83151b29711e9af1b2e946031e5d036b))
* **siwx:** set an upper bound for the peers of other authors ([b6084fa](https://github.com/TuwaIO/siwx/commit/b6084faf83151b29711e9af1b2e946031e5d036b))

## [0.8.4](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.8.3...siwx-server-v0.8.4) (2026-11-26)


### Bug Fixes

* a sign-in is of one chain: the account must be on the chain of the message ([#39](https://github.com/TuwaIO/siwx/issues/39)) ([33996b0](https://github.com/TuwaIO/siwx/commit/33996b08776c3a1eccddbe16fb1da79efb95a728))

## [0.8.3](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.8.2...siwx-server-v0.8.3) (2026-11-17)


### Bug Fixes

* **deps:** Next.js 16.4.6, docs-ui 0.12.3, and the latest external packages ([#37](https://github.com/TuwaIO/siwx/issues/37)) ([1f586f8](https://github.com/TuwaIO/siwx/commit/1f586f88a5b7164029ff83ab88e55c129f4c1bc3))

## [0.8.2](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.8.1...siwx-server-v0.8.2) (2026-11-07)


### Bug Fixes

* SIWX takes the address rule and the storage guard from Orbit, and dependencies are updated ([#29](https://github.com/TuwaIO/siwx/issues/29)) ([a4b0198](https://github.com/TuwaIO/siwx/commit/a4b019847efd0fc3b4176b2bfdd1d0453a577352))

## [0.8.1](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.8.0...siwx-server-v0.8.1) (2026-10-28)


### Bug Fixes

* **deps:** update dependencies except TypeScript ([a1c035f](https://github.com/TuwaIO/siwx/commit/a1c035f18da34acb14ed5a210d6a0886288bb4db))

## [0.8.0](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.7.2...siwx-server-v0.8.0) (2026-10-20)


### Features

* sign with the shared message signer of @tuwaio/orbit-solana ([0588d2e](https://github.com/TuwaIO/siwx/commit/0588d2e42aa68450ffb74b2d07db202f8fd76ad9))

## [0.7.2](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.7.1...siwx-server-v0.7.2) (2026-10-15)


### Bug Fixes

* updated packages ([b29a7c3](https://github.com/TuwaIO/siwx/commit/b29a7c3f6541e2ee47447bd8e2a52924f4a255ef))

## [0.7.1](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.7.0...siwx-server-v0.7.1) (2026-10-10)


### Bug Fixes

* scope the JWT subject of smart contract wallets to their chain ([1cb7f03](https://github.com/TuwaIO/siwx/commit/1cb7f0393f702dbf848f72eadfb6b35bfa2a952e))

## [0.7.0](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.6.0...siwx-server-v0.7.0) (2026-10-09)


### Features

* sign in with Solana off-chain messages, support useWallet() of wallet-adapter v3, validate buildMessage fields and accept only RFC 3986 domains ([bae3ee0](https://github.com/TuwaIO/siwx/commit/bae3ee067f88015a97e5572c0dc19a0f7db7e3fe))

## [0.6.0](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.5.1...siwx-server-v0.6.0) (2026-10-07)


### Features

* JWT and JWKS, smart wallets on every chain, chain IDs through orbit ([0efe30a](https://github.com/TuwaIO/siwx/commit/0efe30ab353b579dbe0a8f326232bf5563a7263c))

## [0.5.1](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.5.0...siwx-server-v0.5.1) (2026-10-03)


### Bug Fixes

* updated peers ([646c9d8](https://github.com/TuwaIO/siwx/commit/646c9d8f8cdc2024a9aaed1e3c1eda596bf850e0))

## [0.5.0](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.4.3...siwx-server-v0.5.0) (2026-10-03)


### Features

* updated solana chain id logic ([af70deb](https://github.com/TuwaIO/siwx/commit/af70deb941e25a38a8703e95f631f599187f976e))

## [0.4.3](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.4.2...siwx-server-v0.4.3) (2026-10-01)


### Bug Fixes

* updated docs and minor code fix ([9b08db1](https://github.com/TuwaIO/siwx/commit/9b08db1898f02d2ad4e25591b0a074e2251c8280))

## [0.4.2](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.4.1...siwx-server-v0.4.2) (2026-10-01)


### Bug Fixes

* updated docs ([7e254fe](https://github.com/TuwaIO/siwx/commit/7e254fecbcad0a7a9928c06ba5184d6086c662dc))

## [0.4.1](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.4.0...siwx-server-v0.4.1) (2026-09-30)


### Bug Fixes

* updated docs links and packages ([8a4f681](https://github.com/TuwaIO/siwx/commit/8a4f681cb0e4712ac21f77313a1f0a22fb8a9cbe))

## [0.4.0](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.3.0...siwx-server-v0.4.0) (2026-09-26)


### Features

* packages docs layout, persisted siwx-react session and security fixes ([816f1cb](https://github.com/TuwaIO/siwx/commit/816f1cbf55390f5d013f30e83668a7b9f8cf3dfc))

## [0.3.0](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.2.2...siwx-server-v0.3.0) (2026-09-08)


### Features

* update ([9a43b13](https://github.com/TuwaIO/siwx/commit/9a43b13a7a903bf52a9b205b8ca531352b0ae59c))

## [0.2.2](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.2.1...siwx-server-v0.2.2) (2026-08-14)

### Bug Fixes

- logic & updated docs & added new tests ([5afdbf8](https://github.com/TuwaIO/siwx/commit/5afdbf8444bc2b94d7f938774996543e40e8ee51))
- updated packages ([88a125a](https://github.com/TuwaIO/siwx/commit/88a125a446fcd52d85e61a4921716a207094c06a))

## [0.2.1](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.2.0...siwx-server-v0.2.1) (2026-08-14)

### Bug Fixes

- added getSiwxServerSession ([8edff79](https://github.com/TuwaIO/siwx/commit/8edff794ebb1516905575f70c725708f609cdf1d))

## [0.2.0](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.1.0...siwx-server-v0.2.0) (2026-08-14)

### Features

- updated security logic ([3734560](https://github.com/TuwaIO/siwx/commit/373456067828708e00b66b1f40ba6bc0bd37fcf6))

## [0.1.0](https://github.com/TuwaIO/siwx/compare/siwx-server-v0.0.1...siwx-server-v0.1.0) (2026-08-08)

### Features

- initialized repository structure ([09eb108](https://github.com/TuwaIO/siwx/commit/09eb108718ca0fbc6fd96fa980ed6a900a00adb2))

### Bug Fixes

- added next helper ([38c3a86](https://github.com/TuwaIO/siwx/commit/38c3a86a4f2ede00b00c21f5bf6ebea6fa7bbcee))
- docs ([635cad2](https://github.com/TuwaIO/siwx/commit/635cad282f213892454d5971831155271a225905))
- initialize ([fed1d55](https://github.com/TuwaIO/siwx/commit/fed1d55ee94c7187b1b7f48b389388a328bd3788))
- logic ([b9b1249](https://github.com/TuwaIO/siwx/commit/b9b124994d5ac633a6d509fd0c9a5e5efdaac504))
- release prepared ([857a1c1](https://github.com/TuwaIO/siwx/commit/857a1c1a5b9e24a95b4d861b5776838ba946ddf1))
- updated docs; pre prod ready ([626c94c](https://github.com/TuwaIO/siwx/commit/626c94cfe8fcb8d8d8caa69ff91c81d6883a0fec))
