/**
 * @file How each chain family writes a sign-in message. `buildMessage` writes by it and `parseMessage` reads by it.
 *
 * Every text keeps to the narrowest reading of its standard: a wallet that knows the standard shows no request for a text
 * that leaves it anywhere, and one that does not know it shows the text as it is.
 */

import {
  getSolanaChainId,
  getSolanaCluster,
  parseCaip2ChainId,
  toCaip2ChainId,
  toEvmChainId,
} from '@tuwaio/orbit-core';

import type { SiwxChainNamespace } from './types';

/** A chain as a text names it: on the line `Chain ID`, or as the first of the resources. */
export type WrittenChain = { line: string } | { resource: string };

/** The text of one chain family. */
export interface MessageText {
  /** The name of its accounts in the first line: `… sign in with your Ethereum account:`. */
  accountName: string;
  /** The standard whose grammar the text keeps to, as an error names it. */
  standard: string;
  /** The form of its CAIP-2 chain IDs, as an error names it. */
  chainForm: string;
  /** What stands in the place of a missing statement. Without it the place is an empty line. */
  defaultStatement?: string;
  /** How the text names a CAIP-2 chain ID, or `undefined` for a chain it has no name for. */
  writeChain: (chainId: string) => WrittenChain | undefined;
  /** The CAIP-2 chain ID of a chain as a text names it, or `undefined` for one that is none of the family. */
  readChain: (chain: WrittenChain) => string | undefined;
}

/** A CAIP-2 chain ID of Solana, a cluster by its genesis hash, or `undefined` for a chain of another family. */
const solanaChainId = (chain: string): string | undefined =>
  getSolanaChainId(chain) ?? (parseCaip2ChainId(chain)?.namespace === 'solana' ? chain : undefined);

/** The text of every chain family SIWX signs in, by its CAIP-2 namespace. */
export const MESSAGE_TEXTS: Readonly<Record<SiwxChainNamespace, MessageText>> = {
  // CAIP-122 takes EIP-4361 for EVM accounts as it is
  eip155: {
    accountName: 'Ethereum',
    standard: 'EIP-4361',
    chainForm: 'eip155:<number>',
    writeChain: (chainId) => {
      const chain = toEvmChainId(chainId);
      return chain === undefined ? undefined : { line: String(chain) };
    },
    readChain: (chain) => {
      const number = 'line' in chain && /^\d+$/.test(chain.line) ? toEvmChainId(chain.line) : undefined;
      return number === undefined ? undefined : toCaip2ChainId(number);
    },
  },
  // The text a wallet writes itself for `solana:signIn`. Two of its parts are optional in the standard, and here it matters
  // what they hold. A wallet that reads the text shows no request without a statement. And it shows none when the line
  // `Chain ID` names another network than the one selected in it, which an app cannot ask a Solana wallet for. The
  // account is the same on every cluster, so the chain stands among the resources: signed with the rest, and not compared
  solana: {
    accountName: 'Solana',
    standard: 'Sign-In with Solana',
    chainForm: 'solana:<genesis hash>',
    defaultStatement: 'Sign in to prove that you own this account.',
    writeChain: (chainId) => {
      const resource = solanaChainId(chainId);
      return resource === undefined ? undefined : { resource };
    },
    readChain: (chain) => {
      if ('resource' in chain) return solanaChainId(chain.resource) === chain.resource ? chain.resource : undefined;
      // The line of a text the wallet has written, with the chain as the app named it: `devnet` or `solana:devnet`
      const { line } = chain;
      const cluster = getSolanaCluster(line);
      if (cluster) return [cluster, `solana:${cluster}`].includes(line) ? getSolanaChainId(cluster) : undefined;
      return parseCaip2ChainId(line)?.namespace === 'solana' ? line : undefined;
    },
  },
};
