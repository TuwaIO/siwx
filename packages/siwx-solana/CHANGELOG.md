# Changelog

## [1.0.0](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.7.4...siwx-solana-v1.0.0) (2027-01-01)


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

## [0.7.4](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.7.3...siwx-solana-v0.7.4) (2026-11-26)


### Bug Fixes

* a sign-in is of one chain: the account must be on the chain of the message ([#39](https://github.com/TuwaIO/siwx/issues/39)) ([33996b0](https://github.com/TuwaIO/siwx/commit/33996b08776c3a1eccddbe16fb1da79efb95a728))

## [0.7.3](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.7.2...siwx-solana-v0.7.3) (2026-11-17)


### Bug Fixes

* **deps:** Next.js 16.4.6, docs-ui 0.12.3, and the latest external packages ([#37](https://github.com/TuwaIO/siwx/issues/37)) ([1f586f8](https://github.com/TuwaIO/siwx/commit/1f586f88a5b7164029ff83ab88e55c129f4c1bc3))

## [0.7.2](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.7.1...siwx-solana-v0.7.2) (2026-11-07)


### Bug Fixes

* SIWX takes the address rule and the storage guard from Orbit, and dependencies are updated ([#29](https://github.com/TuwaIO/siwx/issues/29)) ([a4b0198](https://github.com/TuwaIO/siwx/commit/a4b019847efd0fc3b4176b2bfdd1d0453a577352))

## [0.7.1](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.7.0...siwx-solana-v0.7.1) (2026-10-28)


### Bug Fixes

* **deps:** @tuwaio/orbit-solana 0.7.2 ([5beebdc](https://github.com/TuwaIO/siwx/commit/5beebdceb7db1afa80f351e4c129b3ff1f09188a))

## [0.7.0](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.6.2...siwx-solana-v0.7.0) (2026-10-20)


### Features

* sign with the shared message signer of @tuwaio/orbit-solana ([0588d2e](https://github.com/TuwaIO/siwx/commit/0588d2e42aa68450ffb74b2d07db202f8fd76ad9))

## [0.6.2](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.6.1...siwx-solana-v0.6.2) (2026-10-15)


### Bug Fixes

* updated packages ([b29a7c3](https://github.com/TuwaIO/siwx/commit/b29a7c3f6541e2ee47447bd8e2a52924f4a255ef))

## [0.6.1](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.6.0...siwx-solana-v0.6.1) (2026-10-11)


### Bug Fixes

* accept useWallet() of @solana/wallet-adapter v1 and v3 in createSolanaSiwxSigner types ([3387604](https://github.com/TuwaIO/siwx/commit/338760452df6f16bbb6af39dd5ffa7201594c737))

## [0.6.0](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.5.1...siwx-solana-v0.6.0) (2026-10-09)


### Features

* sign in with Solana off-chain messages, support useWallet() of wallet-adapter v3, validate buildMessage fields and accept only RFC 3986 domains ([bae3ee0](https://github.com/TuwaIO/siwx/commit/bae3ee067f88015a97e5572c0dc19a0f7db7e3fe))

## [0.5.1](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.5.0...siwx-solana-v0.5.1) (2026-10-08)


### Bug Fixes

* accept @solana/kit 6+ and React 18 in siwx-solana and siwx-react ([bfb8073](https://github.com/TuwaIO/siwx/commit/bfb80736b380cccc69358305b66d44fdf0b20d0e))

## [0.5.0](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.4.3...siwx-solana-v0.5.0) (2026-10-07)


### Features

* JWT and JWKS, smart wallets on every chain, chain IDs through orbit ([0efe30a](https://github.com/TuwaIO/siwx/commit/0efe30ab353b579dbe0a8f326232bf5563a7263c))

## [0.4.3](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.4.2...siwx-solana-v0.4.3) (2026-10-03)


### Bug Fixes

* updated peers ([646c9d8](https://github.com/TuwaIO/siwx/commit/646c9d8f8cdc2024a9aaed1e3c1eda596bf850e0))

## [0.4.2](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.4.1...siwx-solana-v0.4.2) (2026-10-01)


### Bug Fixes

* updated docs and minor code fix ([9b08db1](https://github.com/TuwaIO/siwx/commit/9b08db1898f02d2ad4e25591b0a074e2251c8280))

## [0.4.1](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.4.0...siwx-solana-v0.4.1) (2026-09-30)


### Bug Fixes

* updated docs links and packages ([8a4f681](https://github.com/TuwaIO/siwx/commit/8a4f681cb0e4712ac21f77313a1f0a22fb8a9cbe))

## [0.4.0](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.3.0...siwx-solana-v0.4.0) (2026-09-26)


### Features

* packages docs layout, persisted siwx-react session and security fixes ([816f1cb](https://github.com/TuwaIO/siwx/commit/816f1cbf55390f5d013f30e83668a7b9f8cf3dfc))

## [0.3.0](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.2.1...siwx-solana-v0.3.0) (2026-09-08)


### Features

* update ([9a43b13](https://github.com/TuwaIO/siwx/commit/9a43b13a7a903bf52a9b205b8ca531352b0ae59c))

## [0.2.1](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.2.0...siwx-solana-v0.2.1) (2026-08-14)

### Bug Fixes

- Enhance SIWX message fields and validation, fix Solana Base58 ([53c3101](https://github.com/TuwaIO/siwx/commit/53c3101ddaf5a9d81bec5f071f67d323e919e8b9))

## [0.2.0](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.1.3...siwx-solana-v0.2.0) (2026-08-14)

### Features

- updated security logic ([3734560](https://github.com/TuwaIO/siwx/commit/373456067828708e00b66b1f40ba6bc0bd37fcf6))

## [0.1.3](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.1.2...siwx-solana-v0.1.3) (2026-08-09)

### Bug Fixes

- solana signer ([32a21ff](https://github.com/TuwaIO/siwx/commit/32a21ffd344a1cf4ce99e7d42cd38d58569cba9b))

## [0.1.2](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.1.1...siwx-solana-v0.1.2) (2026-08-09)

### Bug Fixes

- updated solana signer ([d729ac8](https://github.com/TuwaIO/siwx/commit/d729ac88daf2c3bcf03c9e380f806310b06fdb3f))

## [0.1.1](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.1.0...siwx-solana-v0.1.1) (2026-08-09)

### Bug Fixes

- solana signer logic ([49fda63](https://github.com/TuwaIO/siwx/commit/49fda630d83513d24178bea08b1c695f35c7a608))

## [0.1.0](https://github.com/TuwaIO/siwx/compare/siwx-solana-v0.0.1...siwx-solana-v0.1.0) (2026-08-08)

### Features

- initialized repository structure ([09eb108](https://github.com/TuwaIO/siwx/commit/09eb108718ca0fbc6fd96fa980ed6a900a00adb2))

### Bug Fixes

- added satellite helpers ([ee070bd](https://github.com/TuwaIO/siwx/commit/ee070bdd2ff65c730e0fee4e3a75b864166091f0))
- docs ([635cad2](https://github.com/TuwaIO/siwx/commit/635cad282f213892454d5971831155271a225905))
- initialize ([fed1d55](https://github.com/TuwaIO/siwx/commit/fed1d55ee94c7187b1b7f48b389388a328bd3788))
- logic ([b9b1249](https://github.com/TuwaIO/siwx/commit/b9b124994d5ac633a6d509fd0c9a5e5efdaac504))
- pre-release ready ([9e00d3b](https://github.com/TuwaIO/siwx/commit/9e00d3ba85452b84c97c3a62abd4327d95c89ec5))
- release prepared ([857a1c1](https://github.com/TuwaIO/siwx/commit/857a1c1a5b9e24a95b4d861b5776838ba946ddf1))
- signer logic ([5bd36b8](https://github.com/TuwaIO/siwx/commit/5bd36b810264d62d40a05e48557149b572817954))
- solana signer ([167aa43](https://github.com/TuwaIO/siwx/commit/167aa43449a41570492d730acd27b9779827d2e5))
- updated solana signer ([937790a](https://github.com/TuwaIO/siwx/commit/937790ab6674ad6603e43d2020db35b698d6f5b0))
