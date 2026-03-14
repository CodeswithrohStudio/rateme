import { NextRequest, NextResponse } from 'next/server';
import { PrivyClient } from '@privy-io/server-auth';
import { getWallet } from '@/lib/server/wallet';
import { sepoliaTokens } from 'starkzap';

const privy = new PrivyClient(
  process.env.NEXT_PUBLIC_PRIVY_APP_ID!,
  process.env.PRIVY_APP_SECRET!,
);

export async function GET(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { userId } = await privy.verifyAuthToken(token);
    const wallet = await getWallet(userId, { deploy: 'never' });

    let balance = '0 STRK';
    try {
      const bal = await wallet.balanceOf(sepoliaTokens.STRK);
      balance = bal.toFormatted();
    } catch (error) {
      console.error('wallet balance lookup failed', error);
    }

    return NextResponse.json({ address: wallet.address, balance });
  } catch (e: any) {
    console.error('wallet route failed', e);
    return NextResponse.json({ error: e?.message || 'Failed' }, { status: 500 });
  }
}
