'use client';

import { StarkZap, OnboardStrategy, Amount, sepoliaTokens, mainnetTokens, fromAddress } from 'starkzap';

const NETWORK = (process.env.NEXT_PUBLIC_NETWORK as 'sepolia' | 'mainnet') || 'sepolia';
const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS!;
const STRK_ADDRESS = process.env.NEXT_PUBLIC_STRK_ADDRESS!;

// Singleton SDK instance (client-side only)
let _sdk: StarkZap | null = null;

export function getSDK(): StarkZap {
  if (!_sdk) {
    _sdk = new StarkZap({ network: NETWORK });
  }
  return _sdk;
}

export const STRK_TOKEN = NETWORK === 'mainnet' ? mainnetTokens.STRK : sepoliaTokens.STRK;

/**
 * Connect wallet using Cartridge Controller (social login / passkeys).
 * Requests pre-approval for all RateMe contract interactions so users
 * don't get prompted for every transaction.
 */
export async function connectWithCartridge() {
  const sdk = getSDK();
  const { wallet } = await sdk.onboard({
    strategy: OnboardStrategy.Cartridge,
    cartridge: {
      policies: [
        // Allow STRK approval (for staking)
        { target: STRK_ADDRESS, method: 'approve' },
        // Allow all RateMe contract methods
        { target: CONTRACT_ADDRESS, method: 'create_poll' },
        { target: CONTRACT_ADDRESS, method: 'submit_rating' },
        { target: CONTRACT_ADDRESS, method: 'close_poll' },
      ],
    },
  });
  return wallet;
}

/**
 * Approve STRK + call create_poll in a single batched transaction.
 * Uses StarkZap's TxBuilder for atomic execution.
 */
export async function createPollTx(
  wallet: Awaited<ReturnType<typeof connectWithCartridge>>,
  categoryFelt: string,
  selfScore: number,
  stakeStrk: string,
) {
  const stakeWei = BigInt(stakeStrk) * BigInt('1000000000000000000');
  const stakeAmount = Amount.parse(stakeStrk, STRK_TOKEN);
  const stakeU256 = toU256Calldata(stakeWei);

  const tx = await wallet
    .tx()
    .approve(STRK_TOKEN, fromAddress(CONTRACT_ADDRESS), stakeAmount)
    .add({
      contractAddress: CONTRACT_ADDRESS,
      entrypoint: 'create_poll',
      calldata: [categoryFelt, selfScore.toString(), ...stakeU256],
    })
    .send();

  await tx.wait();
  return tx;
}

/**
 * Approve 1 STRK + call submit_rating in a single batched transaction.
 */
export async function submitRatingTx(
  wallet: Awaited<ReturnType<typeof connectWithCartridge>>,
  pollId: bigint,
  score: number,
) {
  const raterStakeAmount = Amount.parse('1', STRK_TOKEN);
  const pollIdU256 = toU256Calldata(pollId);

  const tx = await wallet
    .tx()
    .approve(STRK_TOKEN, fromAddress(CONTRACT_ADDRESS), raterStakeAmount)
    .add({
      contractAddress: CONTRACT_ADDRESS,
      entrypoint: 'submit_rating',
      calldata: [...pollIdU256, score.toString()],
    })
    .send();

  await tx.wait();
  return tx;
}

/**
 * Close a poll — no staking needed, just the contract call.
 */
export async function closePollTx(
  wallet: Awaited<ReturnType<typeof connectWithCartridge>>,
  pollId: bigint,
) {
  const pollIdU256 = toU256Calldata(pollId);

  const tx = await wallet.execute([
    {
      contractAddress: CONTRACT_ADDRESS,
      entrypoint: 'close_poll',
      calldata: pollIdU256,
    },
  ]);

  await tx.wait();
  return tx;
}

/**
 * Get STRK balance for the connected wallet.
 */
export async function getStrkBalance(
  wallet: Awaited<ReturnType<typeof connectWithCartridge>>,
): Promise<string> {
  const balance = await wallet.balanceOf(STRK_TOKEN);
  return balance.toFormatted();
}

/** Encode a bigint as [low, high] u256 calldata strings */
function toU256Calldata(value: bigint): [string, string] {
  const MASK_128 = BigInt('0xffffffffffffffffffffffffffffffff');
  const low = (value & MASK_128).toString();
  const high = (value >> BigInt(128)).toString();
  return [low, high];
}
