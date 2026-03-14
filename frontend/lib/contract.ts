import { RpcProvider, shortString } from 'starknet';
import type { Poll, PollResult, CategoryId } from './types';
import { CATEGORIES } from './types';

const PROVIDER = new RpcProvider({
  nodeUrl:
    process.env.NEXT_PUBLIC_RPC_URL ||
    'https://starknet-sepolia.public.blastapi.io/rpc/v0_7',
});

const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS!;

/** Encode a u256 as [low, high] calldata strings */
function u256Calldata(value: bigint): string[] {
  const MASK_128 = BigInt('0xffffffffffffffffffffffffffffffff');
  return [(value & MASK_128).toString(), (value >> BigInt(128)).toString()];
}

/** Decode a felt252 category back to its CategoryId */
function decodeCategoryFelt(felt: string): CategoryId {
  try {
    const bigVal = BigInt(felt);
    const hex = bigVal.toString(16);
    const decoded = shortString.decodeShortString('0x' + hex);
    const match = CATEGORIES.find((c) => c.id === decoded);
    if (match) return match.id;
  } catch {}
  return 'rizz';
}

/** Encode a category id as a felt252 hex string for calldata */
export function encodeCategoryFelt(categoryId: CategoryId): string {
  return shortString.encodeShortString(categoryId);
}

/**
 * Fetch poll metadata via raw provider call.
 * Cairo return order: [creator, category, self_score, stake.low, stake.high,
 *                      total_ratings, is_closed, created_at]
 */
export async function fetchPoll(pollId: string): Promise<Poll | null> {
  if (!CONTRACT_ADDRESS) return null;
  try {
    const result = await PROVIDER.callContract({
      contractAddress: CONTRACT_ADDRESS,
      entrypoint: 'get_poll',
      calldata: u256Calldata(BigInt(pollId)),
    });

    const [
      creator,
      categoryFelt,
      selfScoreFelt,
      stakeLow,
      stakeHigh,
      totalRatingsFelt,
      isClosedFelt,
      createdAtFelt,
    ] = result;

    const stakeWei =
      (BigInt(stakeLow ?? '0') & BigInt('0xffffffffffffffffffffffffffffffff')) +
      (BigInt(stakeHigh ?? '0') << BigInt(128));

    return {
      id: pollId,
      creator: creator ?? '0x0',
      category: decodeCategoryFelt(categoryFelt ?? '0x0'),
      selfScore: Number(BigInt(selfScoreFelt ?? '0')),
      creatorStake: stakeWei,
      totalRatings: Number(BigInt(totalRatingsFelt ?? '0')),
      isClosed: BigInt(isClosedFelt ?? '0') !== BigInt(0),
      createdAt: Number(BigInt(createdAtFelt ?? '0')),
    };
  } catch (e) {
    console.error('fetchPoll error:', e);
    return null;
  }
}

/**
 * Fetch poll result (only available after poll is closed).
 * Cairo return: [self_score, avg_score, gap, is_delusional]
 */
export async function fetchResult(pollId: string): Promise<PollResult | null> {
  if (!CONTRACT_ADDRESS) return null;
  try {
    const result = await PROVIDER.callContract({
      contractAddress: CONTRACT_ADDRESS,
      entrypoint: 'get_result',
      calldata: u256Calldata(BigInt(pollId)),
    });

    const [selfScoreFelt, avgScoreFelt, gapFelt, isDelusionalFelt] = result;
    return {
      selfScore: Number(BigInt(selfScoreFelt ?? '0')),
      avgScore: Number(BigInt(avgScoreFelt ?? '0')),
      gap: Number(BigInt(gapFelt ?? '0')),
      isDelusional: BigInt(isDelusionalFelt ?? '0') !== BigInt(0),
    };
  } catch (e) {
    console.error('fetchResult error:', e);
    return null;
  }
}

/** Get total number of polls created */
export async function fetchPollCount(): Promise<number> {
  if (!CONTRACT_ADDRESS) return 0;
  try {
    const result = await PROVIDER.callContract({
      contractAddress: CONTRACT_ADDRESS,
      entrypoint: 'get_poll_count',
      calldata: [],
    });
    return Number(BigInt(result[0] ?? '0'));
  } catch {
    return 0;
  }
}

/** Check if a specific address has already rated a poll */
export async function fetchHasRated(pollId: string, raterAddress: string): Promise<boolean> {
  if (!CONTRACT_ADDRESS) return false;
  try {
    const result = await PROVIDER.callContract({
      contractAddress: CONTRACT_ADDRESS,
      entrypoint: 'has_rated',
      calldata: [...u256Calldata(BigInt(pollId)), raterAddress],
    });
    return BigInt(result[0] ?? '0') !== BigInt(0);
  } catch {
    return false;
  }
}

/** Shorten an address for display */
export function shortAddr(addr: string): string {
  if (!addr || addr.length < 10) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

/** Format STRK amount from wei to human-readable */
export function formatStrk(wei: bigint): string {
  const strk = Number(wei) / 1e18;
  return strk.toFixed(strk < 1 ? 4 : 2) + ' STRK';
}
