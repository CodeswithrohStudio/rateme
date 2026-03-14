import crypto from 'crypto';
import { StarkZap, StarkSigner } from 'starkzap';
import { Account, RpcProvider } from 'starknet';

const PRIVY_APP_SECRET = process.env.PRIVY_APP_SECRET!;
const AVNU_API_KEY = process.env.AVNU_PAYMASTER_API_KEY!;
const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL!;
const STRK_ADDRESS = process.env.NEXT_PUBLIC_STRK_ADDRESS!;
const TREASURY_ACCOUNT_ADDRESS = process.env.TREASURY_ACCOUNT_ADDRESS?.trim();
const TREASURY_PRIVATE_KEY = process.env.TREASURY_PRIVATE_KEY?.trim();

type WalletOptions = {
  deploy?: 'if_needed' | 'never';
  feeMode?: 'sponsored' | 'user_pays';
};

function getProvider() {
  return new RpcProvider({ nodeUrl: RPC_URL, blockIdentifier: 'latest' });
}

/** Derive a deterministic Starknet private key from Privy userId */
export function derivePrivateKey(userId: string): string {
  const hmac = crypto.createHmac('sha256', PRIVY_APP_SECRET + ':starknet:v1');
  hmac.update(userId);
  const hex = hmac.digest('hex');
  // Trim to 248 bits (31 bytes) for Starknet
  return '0x0' + hex.slice(0, 62);
}

function createSDK(rpcUrl: string, feeMode?: WalletOptions['feeMode']): StarkZap {
  const sdk = new StarkZap({
    network: 'sepolia',
    rpcUrl,
    ...(feeMode === 'sponsored' &&
      AVNU_API_KEY && {
        paymaster: {
          nodeUrl: 'https://sepolia.paymaster.avnu.fi',
          headers: {
            'x-paymaster-api-key': AVNU_API_KEY,
          },
        },
      }),
  });
  (sdk as any).provider.blockIdentifier = 'latest';
  return sdk;
}

function toU256Calldata(value: bigint): [string, string] {
  const mask = BigInt('0xffffffffffffffffffffffffffffffff');
  return [(value & mask).toString(), (value >> BigInt(128)).toString()];
}

function formatError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === 'string' ? error : 'Unknown error';
}

async function connectWallet(userId: string, rpcUrl: string, options: WalletOptions = {}) {
  const privateKey = derivePrivateKey(userId);
  const sdk = createSDK(rpcUrl, options.feeMode);
  const signer = new StarkSigner(privateKey);
  const wallet = await sdk.connectWallet({
    account: { signer },
    ...(options.feeMode && { feeMode: options.feeMode }),
  });

  if (options.deploy && options.deploy !== 'never') {
    await wallet.ensureReady({
      deploy: options.deploy,
      ...(options.feeMode && { feeMode: options.feeMode }),
    });
  }

  return wallet;
}

export async function getWallet(userId: string, options: WalletOptions = {}) {
  try {
    return await connectWallet(userId, RPC_URL, options);
  } catch (error) {
    throw new Error(`Wallet initialization failed for ${RPC_URL}: ${formatError(error)}`);
  }
}

export async function fundWalletIfNeeded(address: string, minimumWei: bigint) {
  if (!TREASURY_ACCOUNT_ADDRESS || !TREASURY_PRIVATE_KEY) {
    return { funded: false, reason: 'Treasury wallet not configured' };
  }

  const provider = getProvider();
  const treasury = new Account(
    provider,
    TREASURY_ACCOUNT_ADDRESS,
    TREASURY_PRIVATE_KEY,
    '1',
    '0x3',
  );

  const token = await provider.callContract({
    contractAddress: STRK_ADDRESS,
    entrypoint: 'balanceOf',
    calldata: [address],
  }, 'latest');

  const low = BigInt(token[0] ?? '0');
  const high = BigInt(token[1] ?? '0');
  const balance = low + (high << BigInt(128));

  if (balance >= minimumWei) {
    return { funded: false, reason: 'Already funded' };
  }

  const topUpWei = minimumWei - balance;
  const amount = toU256Calldata(topUpWei);
  const { transaction_hash } = await treasury.execute([
    {
      contractAddress: STRK_ADDRESS,
      entrypoint: 'transfer',
      calldata: [address, ...amount],
    },
  ]);

  await provider.waitForTransaction(transaction_hash);
  return { funded: true, amountWei: topUpWei.toString(), hash: transaction_hash };
}
