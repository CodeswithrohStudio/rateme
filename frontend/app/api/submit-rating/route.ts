import { NextRequest, NextResponse } from 'next/server';
import { PrivyClient } from '@privy-io/server-auth';
import { getWallet } from '@/lib/server/wallet';
import { Amount, sepoliaTokens, fromAddress } from 'starkzap';

const privy = new PrivyClient(
  process.env.NEXT_PUBLIC_PRIVY_APP_ID!,
  process.env.PRIVY_APP_SECRET!,
);

const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS!;
const STRK_TOKEN = sepoliaTokens.STRK;

function toU256Calldata(value: bigint): [string, string] {
  const MASK_128 = BigInt('0xffffffffffffffffffffffffffffffff');
  return [(value & MASK_128).toString(), (value >> BigInt(128)).toString()];
}

export async function POST(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { userId } = await privy.verifyAuthToken(token);
    const { pollId, score } = await req.json();

    const wallet = await getWallet(userId);
    const raterStake = Amount.parse('1', STRK_TOKEN);
    const pollIdU256 = toU256Calldata(BigInt(pollId));

    const tx = await wallet
      .tx()
      .approve(STRK_TOKEN, fromAddress(CONTRACT_ADDRESS), raterStake)
      .add({
        contractAddress: CONTRACT_ADDRESS,
        entrypoint: 'submit_rating',
        calldata: [...pollIdU256, score.toString()],
      })
      .send({ feeMode: 'sponsored' });

    await tx.wait();
    return NextResponse.json({ hash: tx.hash });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Transaction failed' }, { status: 500 });
  }
}
