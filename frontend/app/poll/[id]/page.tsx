'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useWallet } from '@/hooks/useWallet';
import { fetchPoll, fetchHasRated } from '@/lib/contract';
import { CATEGORIES, type Poll } from '@/lib/types';

interface PageProps {
  params: { id: string };
}

export default function PollPage({ params }: PageProps) {
  const pollId = params.id;
  const { address, connecting, isConnected, isReady, connect, balance, submitRating } = useWallet();

  const [poll, setPoll] = useState<Poll | null>(null);
  const [loading, setLoading] = useState(true);
  const [score, setScore] = useState(5);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [hasRated, setHasRated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const p = await fetchPoll(pollId);
      setPoll(p);
      setLoading(false);
    }
    load();
    const interval = setInterval(load, 15000);
    return () => clearInterval(interval);
  }, [pollId]);

  useEffect(() => {
    if (!address || !pollId) return;
    fetchHasRated(pollId, address).then(setHasRated);
  }, [address, pollId]);

  const handleSubmitRating = useCallback(async () => {
    if (!poll) return;
    setSubmitting(true);
    setError(null);
    try {
      const tx = await submitRating(pollId, score);
      setTxHash(tx.hash);
      setSubmitted(true);
      setHasRated(true);
      const updated = await fetchPoll(pollId);
      if (updated) setPoll(updated);
    } catch (e: any) {
      setError(e?.message || 'Transaction failed.');
    } finally {
      setSubmitting(false);
    }
  }, [poll, pollId, score, submitRating]);

  const category = poll ? CATEGORIES.find((c) => c.id === poll.category) : null;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-brand-dark">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
          <p className="text-white/50 font-mono text-sm">loading poll...</p>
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
          <p className="text-white/50 mb-6 font-mono text-sm">this poll doesn't exist yet.</p>
          <Link href="/" className="btn-brutal inline-block">GO HOME</Link>
        </div>
      </div>
    );
  }

  if (poll.isClosed) {
    return (
      <div className="min-h-screen flex items-center justify-center text-center px-6 bg-brand-dark">
        <div>
          <div className="text-5xl mb-4">🔒</div>
          <h1 className="text-2xl font-black text-white mb-2 uppercase">POLL IS CLOSED</h1>
          <p className="text-white/50 mb-6 font-mono text-sm">
            {poll.totalRatings} people rated. the verdict is in.
          </p>
          <Link href={`/result/${pollId}`} className="btn-brutal inline-block">SEE THE RESULT →</Link>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center text-center px-6 bg-brand-dark">
        <div className="max-w-sm w-full">
          <div className="brutalist-card p-8">
            <div className="text-5xl mb-4">✅</div>
            <h1 className="text-3xl font-black text-white mb-2 uppercase tracking-tight">RATING SUBMITTED</h1>
            <p className="text-white/50 mb-2 font-mono text-sm">
              you rated this {category?.label ?? 'poll'} a <span className="text-accent font-bold">{score}/10</span>.
            </p>
            <p className="text-white/30 text-sm mb-8 font-mono">your 1 STRK is locked. accurate raters win. outliers lose.</p>
            {txHash && (
              <div className="text-xs text-white/30 mb-6 font-mono">
                tx: <a href={`https://sepolia.starkscan.co/tx/${txHash}`} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">{txHash.slice(0, 16)}...</a>
              </div>
            )}
            <Link href="/" className="text-white/40 hover:text-accent text-sm transition-colors font-mono">create your own poll →</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-dark">
      <nav className="flex items-center justify-between px-6 py-4 border-b-2 border-white/10">
        <Link href="/" className="font-black text-xl text-white tracking-tighter">RATEME <span className="text-accent">💸</span></Link>
        {isConnected ? (
          <div className="flex items-center gap-2">
            {balance && <span className="text-sm text-accent font-mono font-bold">{balance}</span>}
            <div className="flex items-center gap-2 border-2 border-white/20 px-3 py-1.5 rounded text-sm font-mono">
              <span className="w-2 h-2 rounded-full bg-accent inline-block" />
              {address?.slice(0, 6)}...{address?.slice(-4)}
            </div>
          </div>
        ) : (
          <button onClick={connect} disabled={connecting || !isReady} className="btn-brutal-sm">{connecting ? 'CONNECTING...' : 'LOGIN'}</button>
        )}
      </nav>

      <div className="max-w-lg mx-auto px-6 py-10">
        <div className="text-center mb-10">
          <div className="text-6xl mb-3">{category?.emoji ?? '🎯'}</div>
          <div className="inline-flex items-center gap-2 border border-white/20 text-white/60 text-xs font-bold px-4 py-2 rounded-full mb-4 uppercase tracking-widest font-mono">
            Anonymous Rating
          </div>
          <h1 className="text-4xl font-black text-white mb-2 uppercase tracking-tight">
            RATE THEIR {category?.label?.toUpperCase() ?? 'VIBE'}
          </h1>
          <p className="text-white/50 text-sm font-mono">
            {poll.totalRatings} {poll.totalRatings === 1 ? 'person has' : 'people have'} rated.
            creator staked {Number(poll.creatorStake) / 1e18} STRK.
          </p>
        </div>

        <div className="brutalist-card p-8 mb-6 text-center">
          <div className="text-white/50 text-xs uppercase tracking-wider mb-4 font-mono">what do you think? be honest.</div>
          <div className="font-black text-[100px] leading-none text-accent mb-2">{score}</div>
          <div className="text-white/40 text-xl mb-8 font-mono">/ 10</div>
          <input type="range" min={0} max={10} value={score} onChange={(e) => setScore(Number(e.target.value))} className="score-slider mb-4" />
          <div className="flex justify-between text-white/30 text-xs mb-6 font-mono"><span>0</span><span>5</span><span>10</span></div>
          <span className="text-sm text-white/50 font-mono">
            {score <= 3 ? '😬 harsh but honest' : score <= 5 ? '🤷 meh, fair' : score <= 7 ? '👍 decent' : score <= 9 ? '🔥 actually good' : '👑 perfect 10'}
          </span>
        </div>

        {hasRated && (
          <div className="border-2 border-green-500/30 bg-green-900/10 rounded p-4 mb-6 text-center text-green-400 text-sm font-bold font-mono uppercase tracking-wide">
            ✓ YOU ALREADY RATED THIS POLL
          </div>
        )}

        {!hasRated && (
          <div className="border-2 border-yellow-500/30 bg-yellow-900/10 rounded p-4 mb-6">
            <div className="text-yellow-400 font-bold text-sm mb-1 uppercase tracking-wide">💰 1 STRK STAKE REQUIRED</div>
            <div className="text-white/50 text-sm font-mono">accurate raters (±1 of avg) get stake back. outliers lose it.</div>
          </div>
        )}

        {error && (
          <div className="border-2 border-red-500/50 bg-red-900/20 text-red-400 rounded p-4 mb-6 text-sm font-mono">{error}</div>
        )}

        {hasRated ? (
          <button disabled className="btn-brutal w-full opacity-40 cursor-not-allowed">ALREADY RATED</button>
        ) : !isConnected ? (
          <button onClick={connect} disabled={connecting || !isReady} className="btn-brutal w-full">
            {connecting ? 'CONNECTING...' : 'LOGIN TO RATE'}
          </button>
        ) : (
          <button onClick={handleSubmitRating} disabled={submitting} className="btn-brutal w-full">
            {submitting ? (
              <span className="flex items-center justify-center gap-3">
                <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                STAKING + SUBMITTING...
              </span>
            ) : `SUBMIT ${score}/10 (STAKE 1 STRK)`}
          </button>
        )}

        <p className="text-white/20 text-xs text-center mt-4 font-mono">anonymous • gasless via avnu paymaster</p>
      </div>
    </div>
  );
}
