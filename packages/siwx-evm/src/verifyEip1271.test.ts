import { buildMessage, type SiwxChainId } from '@tuwaio/siwx-core';
import { createPublicClient, type Hex, http, type PublicClient, serializeErc6492Signature } from 'viem';
import { base, mainnet, zksync } from 'viem/chains';
import { describe, expect, it, vi } from 'vitest';

import type { EvmVerifyClient, EvmVerifyOptions } from './types';
import { verifyEip1271, verifyEvmSignature } from './verify';

const SMART_CONTRACT_ADDRESS = '0x1111111111111111111111111111111111111111';
const FACTORY = '0x2222222222222222222222222222222222222222';
const SIGNATURE = `0x${'ab'.repeat(65)}` as Hex;

function messageOn(chainId: SiwxChainId): string {
  return buildMessage({
    domain: 'app.tuwa.io',
    address: `${chainId}:${SMART_CONTRACT_ADDRESS}`,
    uri: 'https://app.tuwa.io',
    version: '1',
    chainId,
    nonce: 'a4f3b2c1d0e5f678',
    issuedAt: '2026-08-06T08:00:00.000Z',
  });
}

/** A client whose `eth_call` answers what the ERC-6492 universal validator would: `0x01` valid, `0x00` invalid. */
function clientOf(chainId: number | undefined, valid = true) {
  const answer = (valid ? '0x01' : '0x00') as Hex;
  const call = vi.fn(async () => ({ data: answer }));
  const request = vi.fn(async ({ params }: { params: [{ data: Hex }] }) => {
    await (call as (arg: { data: Hex }) => Promise<{ data: Hex }>)(params[0]);
    return answer;
  });
  return {
    client: { chain: chainId === undefined ? undefined : { id: chainId }, call, request } as unknown as PublicClient,
    call,
  };
}

describe('verifyEip1271()', () => {
  it('verifies a deployed contract wallet on the chain of the message', async () => {
    const { client, call } = clientOf(1);

    const result = await verifyEip1271(messageOn('eip155:1'), SIGNATURE, { publicClient: client });

    expect(result).toMatchObject({ success: true, method: 'eip1271' });
    expect(result.data?.address).toBe(`eip155:1:${SMART_CONTRACT_ADDRESS}`);
    expect(call).toHaveBeenCalledTimes(1);
    const { data } = (call.mock.calls[0] as unknown as [{ data: Hex }])[0];
    expect(data).toContain(SMART_CONTRACT_ADDRESS.slice(2));
    expect(data).toContain(SIGNATURE.slice(2));
  });

  // The text names one network, on which the wallet is asked
  it('refuses a message that names another network beside the address', async () => {
    const { client, call } = clientOf(8453);
    const message = messageOn('eip155:8453').replace(
      `\n${SMART_CONTRACT_ADDRESS}`,
      `\neip155:1:${SMART_CONTRACT_ADDRESS}`,
    );
    expect(message).toContain(`\neip155:1:${SMART_CONTRACT_ADDRESS}\n`);

    const result = await verifyEip1271(message, SIGNATURE, { publicClient: client });

    expect(result.success).toBe(false);
    expect(result.error).toContain('address');
    expect(call).not.toHaveBeenCalled();
  });

  it('verifies a counterfactual wallet that signed with an ERC-6492 wrapper', async () => {
    const { client } = clientOf(8453);
    const wrapped = serializeErc6492Signature({ address: FACTORY, data: '0xdeadbeef', signature: SIGNATURE });

    const result = await verifyEip1271(messageOn('eip155:8453'), wrapped, { publicClient: client });

    expect(result).toMatchObject({ success: true, method: 'erc6492' });
  });

  it('fails when the wallet rejects the signature', async () => {
    const { client } = clientOf(1, false);

    const result = await verifyEip1271(messageOn('eip155:1'), SIGNATURE, { publicClient: client });

    expect(result.success).toBe(false);
    expect(result.error).toContain('not valid');
  });

  it('asks a client function for the client of the message chain', async () => {
    const base = clientOf(8453);
    const clients = vi.fn((chainId: number) => (chainId === 8453 ? base.client : undefined));

    const onBase = await verifyEip1271(messageOn('eip155:8453'), SIGNATURE, { publicClient: clients });
    const onOptimism = await verifyEip1271(messageOn('eip155:10'), SIGNATURE, { publicClient: clients });

    expect(onBase.success).toBe(true);
    expect(clients).toHaveBeenCalledWith(8453);
    expect(onOptimism.success).toBe(false);
    expect(onOptimism.error).toContain('eip155:10');
    expect(base.call).toHaveBeenCalledTimes(1);
  });

  it('never checks a signature on a client of another chain', async () => {
    const { client, call } = clientOf(1);

    const result = await verifyEip1271(messageOn('eip155:8453'), SIGNATURE, { publicClient: client });

    expect(result.success).toBe(false);
    expect(result.error).toContain('eip155:8453');
    expect(call).not.toHaveBeenCalled();
  });

  it('refuses a client without a chain', async () => {
    const { client, call } = clientOf(undefined);

    const result = await verifyEip1271(messageOn('eip155:42161'), SIGNATURE, { publicClient: client });

    expect(result.success).toBe(false);
    expect(result.error).toContain('eip155:42161');
    expect(call).not.toHaveBeenCalled();
  });

  it('refuses a chainless or wrong-chain client returned by a client function', async () => {
    const chainless = clientOf(undefined);
    const wrongChain = clientOf(1);

    const resChainless = await verifyEip1271(messageOn('eip155:10'), SIGNATURE, {
      publicClient: () => chainless.client,
    });
    const resWrongChain = await verifyEip1271(messageOn('eip155:10'), SIGNATURE, {
      publicClient: () => wrongChain.client,
    });

    expect(resChainless.success).toBe(false);
    expect(resChainless.error).toContain('eip155:10');
    expect(chainless.call).not.toHaveBeenCalled();

    expect(resWrongChain.success).toBe(false);
    expect(resWrongChain.error).toContain('eip155:10');
    expect(wrongChain.call).not.toHaveBeenCalled();
  });

  it('fails verification when publicClient is omitted', async () => {
    const result = await verifyEip1271(messageOn('eip155:1'), SIGNATURE, {});

    expect(result.success).toBe(false);
    expect(result.error).toContain('requires a publicClient');
  });
});

describe('verifyEvmSignature()', () => {
  it('falls back to the contract wallet check with the client of the message chain', async () => {
    const base = clientOf(8453);

    const result = await verifyEvmSignature(messageOn('eip155:8453'), SIGNATURE, {
      publicClient: (chainId) => (chainId === 8453 ? base.client : undefined),
    });

    expect(result).toMatchObject({ success: true, method: 'eip1271' });
  });
});

describe('EvmVerifyOptions', () => {
  it('takes the clients of chains with their own formatters, alone or from a function', () => {
    const clients = new Map<number, EvmVerifyClient>(
      [mainnet, base, zksync].map((chain) => [chain.id, createPublicClient({ chain, transport: http() })]),
    );
    const perChain: EvmVerifyOptions = { publicClient: (chainId) => clients.get(chainId) };
    const single: EvmVerifyOptions = { publicClient: createPublicClient({ chain: base, transport: http() }) };

    expect(typeof perChain.publicClient).toBe('function');
    expect(single.publicClient).toBeDefined();
  });
});
