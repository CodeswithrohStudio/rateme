import crypto from 'crypto';
import { StarkZap, StarkSigner } from 'starkzap';

const PRIVY_APP_SECRET = process.env.PRIVY_APP_SECRET!;
const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL!;
const AVNU_API_KEY = process.env.AVNU_PAYMASTER_API_KEY!;

/** Derive a deterministic Starknet private key from Privy userId */
export function derivePrivateKey(userId: string): string {
  const hmac = crypto.createHmac('sha256', PRIVY_APP_SECRET + ':starknet:v1');
  hmac.update(userId);
  const hex = hmac.digest('hex');
  // Trim to 248 bits (31 bytes) for Starknet
  return '0x0' + hex.slice(0, 62);
}

/** Get a StarkZap SDK instance configured for RateMe */
export function getSDK(): StarkZap {
  return new StarkZap({
    network: 'sepolia',
    rpcUrl: RPC_URL,
    ...(AVNU_API_KEY && {
      paymaster: {
        nodeUrl: `https://paymaster.avnu.fi?api-key=${AVNU_API_KEY}`,
      },
    }),
  });
}

/** Get or create a StarkZap wallet for a given Privy userId */
export async function getWallet(userId: string) {
  const privateKey = derivePrivateKey(userId);
  const sdk = getSDK();
  const signer = new StarkSigner(privateKey);

  const { wallet } = await sdk.onboard({
    strategy: 'signer',
    account: { signer },
    deploy: 'if_needed',
    feeMode: 'sponsored',
  });

  return wallet;
}
