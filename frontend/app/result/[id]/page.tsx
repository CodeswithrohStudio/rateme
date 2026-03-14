'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useWallet } from '@/hooks/useWallet';
import { fetchPoll, fetchResult } from '@/lib/contract';
import { MemeCard } from '@/components/MemeCard';
import { CATEGORIES, type Poll, type PollResult } from '@/lib/types';

interface PageProps {
  params: { id: string };
}

export default function ResultPage({ params }: PageProps) {
  const pollId = params.id;
  const { address, connecting, isConnected, isReady, connect, closePoll } = useWallet();

  const [poll, setPoll] = useState<Poll | null>(null);
  const [result, setResult] = useState<PollResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [closing, setClosing] = useState(false);
  const [closedNow, setClosedNow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  const isCreator = poll && address && poll.creator.toLowerCase() === address.toLowerCase();

  useEffect(() => {
    async function load() {
      setLoading(true);
      const p = await fetchPoll(pollId);
      setPoll(p);
      if (p?.isClosed) {
        const r = await fetchResult(pollId);
        setResult(r);
      }
      setLoading(false);
    }
    load();
  }, [pollId, closedNow]);

  useEffect(() => {
    if (!poll || poll.isClosed) return;
    const interval = setInterval(async () => {
      const p = await fetchPoll(pollId);
      if (p) setPoll(p);
    }, 10000);
    return () => clearInterval(interval);
  }, [poll, pollId]);

  const handleClose = useCallback(async () => {
    setClosing(true);
    setError(null);
    try {
      const tx = await closePoll(pollId);
      setTxHash(tx.hash);
      setClosedNow(true);
      await new Promise((r) => setTimeout(r, 2000));
      const r = await fetchResult(pollId);
      setResult(r);
      const p = await fetchPoll(pollId);
      if (p) setPoll(p);
    } catch (e: any) {
      setError(e?.message || 'Failed to close poll.');
    } finally {
      setClosing(false);
    }
  }, [pollId, closePoll]);

  const category = poll ? CATEGORIES.find((c) => c.id === poll.category) : null;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-brand-dark">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
          <p className="text-white/50 font-mono text-sm">loading result...</p>
        </div>
      </div>
    );
  }

  if (!poll) {
    return (
      <div className="min-h-screen flex items-center justify-center text-center px-6 bg-brand-dark">
        <div>
          <div className="text-5xl mb-4">🔍</div>
          <h1 className="text-2xl font-black text-white mb-2 uppercase">POLL NOT FOUND</h1>
          <Link href="/" className="btn-brutal inline-block mt-4">GO HOME</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-dark">
      <nav className="flex items-center justify-between px-6 py-4 border-b-2 border-white/10">
        <Link href="/" className="font-black text-xl text-white tracking-tighter">RATEME <span className="text-accent">💸</span></Link>
        {isConnected ? (
          <div className="flex items-center gap-2 border-2 border-white/20 px-3 py-1.5 rounded text-sm font-mono">
            <span className="w-2 h-2 rounded-full bg-accent inline-block" />
            {address?.slice(0, 6)}...{address?.slice(-4)}
          </div>
        ) : (
          <button onClick={connect} disabled={connecting || !isReady} className="btn-brutal-sm">
            {connecting ? 'CONNECTING...' : 'LOGIN'}
          </button>
        )}
      </nav>

      <div className="max-w-lg mx-auto px-6 py-10">
        {poll.isClosed && result ? (
          <div>
            <div className="text-center mb-8">
              <div className="text-white/50 text-xs uppercase tracking-widest mb-2 font-mono">the verdict is in</div>
              <h1 className="text-5xl font-black text-white mb-1 uppercase tracking-tight">
                {result.isDelusional ? '🤡 DELUSIONAL' : '💅 BASED'}
              </h1>
              <p className="text-white/50 font-mono text-sm">
                {poll.totalRatings} friend{poll.totalRatings !== 1 ? 's' : ''} rated this {category?.label}
              </p>
            </div>

            <MemeCard result={result} category={poll.category} pollId={pollId} />

            {txHash && (
              <div className="mt-6 text-xs text-white/30 text-center font-mono">
                closed tx: <a href={`https://sepolia.starkscan.co/tx/${txHash}`} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">{txHash.slice(0, 16)}...</a>
              </div>
            )}

            <div className="mt-8 text-center">
              <Link href="/create" className="text-white/40 hover:text-accent transition-colors text-sm font-mono">create your own poll →</Link>
            </div>
          </div>
        ) : (
          <div>
            <div className="text-center mb-8">
              <div className="text-6xl mb-3">{category?.emoji ?? '🎯'}</div>
              <div className="inline-flex items-center gap-2 border border-green-500/30 text-green-400 text-xs font-bold px-4 py-2 rounded-full mb-4 uppercase tracking-widest font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse inline-block" />
                POLL LIVE
              </div>
              <h1 className="text-4xl font-black text-white mb-2 uppercase tracking-tight">
                {category?.label?.toUpperCase()} POLL
              </h1>
              <p className="text-white/50 font-mono text-sm">waiting for the creator to close this poll.</p>
            </div>

            <div className="brutalist-card p-6 mb-6">
              <div className="grid grid-cols-2 gap-6 text-center">
                <div>
                  <div className="text-white/40 text-xs uppercase tracking-wider mb-1 font-mono">raters</div>
                  <div className="text-accent font-black text-5xl">{poll.totalRatings}</div>
                </div>
                <div>
                  <div className="text-white/40 text-xs uppercase tracking-wider mb-1 font-mono">pot at stake</div>
                  <div className="text-accent font-black text-3xl">
                    {(Number(poll.creatorStake) / 1e18 + poll.totalRatings).toFixed(1)}<span className="text-white/40 text-lg"> STRK</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="border border-white/10 rounded p-4 mb-6">
              <div className="text-white/40 text-xs uppercase tracking-wider mb-2 font-mono">rating link (share this)</div>
              <div className="font-mono text-sm text-accent break-all">
                {typeof window !== 'undefined' ? window.location.origin : ''}/poll/{pollId}
              </div>
              <button
                onClick={() => navigator.clipboard.writeText(`${window.location.origin}/poll/${pollId}`)}
                className="text-xs text-white/40 hover:text-accent transition-colors mt-2 font-mono"
              >
                copy link
              </button>
            </div>

            {error && (
              <div className="border-2 border-red-500/50 bg-red-900/20 text-red-400 rounded p-4 mb-6 text-sm font-mono">{error}</div>
            )}

            {isCreator ? (
              <>
                <div className="border-2 border-yellow-500/30 bg-yellow-900/10 rounded p-4 mb-4 text-sm">
                  <div className="text-yellow-400 font-bold mb-1 uppercase tracking-wide text-xs">⚡ YOU CREATED THIS POLL</div>
                  <div className="text-white/50 font-mono">close it when ready. the meme card drops instantly.</div>
                </div>
                <button onClick={handleClose} disabled={closing} className="btn-brutal w-full">
                  {closing ? (
                    <span className="flex items-center justify-center gap-3">
                      <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      CLOSING ON STARKNET...
                    </span>
                  ) : '🔒 CLOSE POLL & REVEAL'}
                </button>
              </>
            ) : (
              <div>
                {!isConnected ? (
                  <button onClick={connect} disabled={connecting || !isReady} className="btn-brutal w-full">LOGIN TO RATE</button>
                ) : (
                  <Link href={`/poll/${pollId}`} className="btn-brutal w-full flex items-center justify-center">
                    RATE THIS POLL (STAKE 1 STRK) →
                  </Link>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
