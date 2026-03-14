'use client';

import { useWallet } from '@/hooks/useWallet';

interface WalletButtonProps {
  className?: string;
}

export function WalletButton({ className = '' }: WalletButtonProps) {
  const { address, balance, connecting, isConnected, connect, disconnect } = useWallet();

  if (isConnected && address) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        {balance && (
          <span className="text-sm text-purple-300 font-mono bg-purple-900/30 px-3 py-1.5 rounded-lg">
            {balance}
          </span>
        )}
        <button
          onClick={disconnect}
          className="flex items-center gap-2 bg-brand-card border border-brand-border px-4 py-2 rounded-xl text-sm font-medium hover:border-purple-500 transition-colors"
        >
          <span className="relative inline-block w-2 h-2">
            <span className="block w-2 h-2 rounded-full bg-emerald-400" />
          </span>
          {address.slice(0, 6)}...{address.slice(-4)}
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={connect}
      disabled={connecting}
      className={`btn-glow text-white font-semibold px-5 py-2.5 rounded-xl text-sm ${className}`}
    >
      {connecting ? (
        <span className="flex items-center gap-2">
          <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Connecting...
        </span>
      ) : (
        'Connect Wallet'
      )}
    </button>
  );
}
