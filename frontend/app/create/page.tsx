'use client';

import { useState, useCallback } from 'react';
import Link from 'next/link';
import { useWallet } from '@/hooks/useWallet';
import { encodeCategoryFelt } from '@/lib/contract';
import { CATEGORIES, STAKE_OPTIONS, type CategoryId } from '@/lib/types';

type Step = 'category' | 'score' | 'stake' | 'confirm';

export default function CreatePage() {
  const { address, connecting, isConnected, isReady, connect, balance, createPoll } = useWallet();

  const [step, setStep] = useState<Step>('category');
  const [category, setCategory] = useState<CategoryId | null>(null);
  const [selfScore, setSelfScore] = useState(7);
  const [stakeStrk, setStakeStrk] = useState('5');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [newPollId, setNewPollId] = useState<string | null>(null);

  const selectedCategory = CATEGORIES.find((c) => c.id === category);

  const handleCreate = useCallback(async () => {
    if (!category) return;
    setCreating(true);
    setError(null);

    try {
      const categoryFelt = encodeCategoryFelt(category);
      const tx = await createPoll(categoryFelt, selfScore, stakeStrk);
      setTxHash(tx.hash);

      const { fetchPollCount } = await import('@/lib/contract');
      const count = await fetchPollCount();
      setNewPollId(count.toString());
    } catch (e: any) {
      setError(e?.message || 'Transaction failed. Please try again.');
    } finally {
      setCreating(false);
    }
  }, [category, selfScore, stakeStrk, createPoll]);

  const copyLink = useCallback(() => {
    if (!newPollId) return;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || window.location.origin;
    const link = `${appUrl}/poll/${newPollId}`;
    navigator.clipboard.writeText(link);
    alert('Link copied!');
  }, [newPollId]);

  if (newPollId) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || window.location.origin;
    const pollLink = `${appUrl}/poll/${newPollId}`;

    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 py-12 bg-brand-dark">
        <div className="w-full max-w-md text-center">
          <div className="brutalist-card p-8 mb-6">
            <div className="text-5xl mb-4">🎯</div>
            <h1 className="text-3xl font-black text-white mb-2 uppercase tracking-tight">POLL CREATED</h1>
            <p className="text-white/50 mb-6 text-sm">Share this link and let the judgment begin.</p>

            <div className="bg-black border-2 border-accent p-4 mb-6 text-left rounded">
              <div className="text-accent text-xs uppercase tracking-widest mb-2 font-bold">Your poll link</div>
              <div className="font-mono text-sm text-white break-all">{pollLink}</div>
            </div>

            <div className="flex flex-col gap-3">
              <button onClick={copyLink} className="btn-brutal w-full">
                COPY LINK
              </button>
              <button
                onClick={async () => {
                  if (navigator.share) {
                    await navigator.share({ url: pollLink, title: `Rate my ${selectedCategory?.label}!` });
                  } else copyLink();
                }}
                className="btn-brutal-outline w-full"
              >
                SHARE TO STORY
              </button>
              <Link
                href={`/result/${newPollId}`}
                className="text-white/40 hover:text-accent transition-colors text-sm mt-2 font-mono"
              >
                View result page →
              </Link>
            </div>

            {txHash && (
              <div className="mt-6 text-xs text-white/30 font-mono">
                tx:{' '}
                <a
                  href={`https://sepolia.starkscan.co/tx/${txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent hover:underline"
                >
                  {txHash.slice(0, 16)}...
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-dark">
      {/* Nav */}
      <nav className="flex items-center justify-between px-6 py-4 border-b-2 border-white/10">
        <Link href="/" className="flex items-center gap-2">
          <span className="font-black text-xl text-white tracking-tighter">RATEME</span>
          <span className="text-accent font-black">💸</span>
        </Link>
        <div className="flex items-center gap-3">
          {isConnected && balance && (
            <span className="text-sm text-accent font-mono font-bold">{balance}</span>
          )}
          {isConnected ? (
            <div className="flex items-center gap-2 border-2 border-white/20 px-3 py-1.5 rounded text-sm font-mono">
              <span className="w-2 h-2 rounded-full bg-accent inline-block" />
              {address?.slice(0, 6)}...{address?.slice(-4)}
            </div>
          ) : (
            <button
              onClick={connect}
              disabled={connecting || !isReady}
              className="btn-brutal-sm"
            >
              {connecting ? 'CONNECTING...' : 'LOGIN'}
            </button>
          )}
        </div>
      </nav>

      <div className="max-w-lg mx-auto px-6 py-10">
        {/* Progress */}
        <div className="flex gap-2 mb-8">
          {(['category', 'score', 'stake', 'confirm'] as Step[]).map((s, i) => (
            <div
              key={s}
              className={`h-1 flex-1 transition-all ${
                ['category', 'score', 'stake', 'confirm'].indexOf(step) >= i
                  ? 'bg-accent'
                  : 'bg-white/10'
              }`}
            />
          ))}
        </div>

        {/* Step 1: Category */}
        {step === 'category' && (
          <div>
            <h1 className="text-4xl font-black text-white mb-1 uppercase tracking-tight">
              WHAT ARE YOU<br />GETTING RATED ON?
            </h1>
            <p className="text-white/40 mb-8 font-mono text-sm">pick your category wisely.</p>
            <div className="grid grid-cols-2 gap-3">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    setCategory(cat.id);
                    setStep('score');
                  }}
                  className={`border-2 p-4 text-left transition-all rounded ${
                    category === cat.id
                      ? 'border-accent bg-accent/10'
                      : 'border-white/20 hover:border-accent/60 bg-brand-card'
                  }`}
                >
                  <div className="text-3xl mb-2">{cat.emoji}</div>
                  <div className="text-white font-bold text-sm uppercase tracking-wide">{cat.label}</div>
                  <div className="text-white/40 text-xs mt-1">{cat.description}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 2: Self Score */}
        {step === 'score' && selectedCategory && (
          <div>
            <button onClick={() => setStep('category')} className="text-white/40 text-sm mb-6 hover:text-accent transition-colors font-mono">
              ← back
            </button>
            <div className="text-5xl mb-3">{selectedCategory.emoji}</div>
            <h1 className="text-4xl font-black text-white mb-1 uppercase tracking-tight">
              RATE YOUR OWN<br />{selectedCategory.label.toUpperCase()}
            </h1>
            <p className="text-white/40 mb-10 font-mono text-sm">be honest... or be humbled.</p>

            <div className="text-center mb-8">
              <div className="font-black text-[120px] leading-none text-accent">{selfScore}</div>
              <div className="text-white/40 text-2xl font-mono">/ 10</div>
            </div>

            <input
              type="range"
              min={0}
              max={10}
              value={selfScore}
              onChange={(e) => setSelfScore(Number(e.target.value))}
              className="score-slider mb-4"
            />

            <div className="flex justify-between text-white/30 text-xs mb-8 font-mono">
              <span>0 — bottom tier</span>
              <span>10 — god tier</span>
            </div>

            <div className="text-center mb-8">
              <span className="border border-white/20 px-4 py-2 rounded text-sm text-white/60 font-mono">
                {selfScore <= 3 ? '😬 bold of you...' : selfScore <= 5 ? '🤔 mid honest' : selfScore <= 7 ? '😏 feeling yourself' : selfScore <= 9 ? '🔥 confident' : '👑 absolutely delusional (we love it)'}
              </span>
            </div>

            <button onClick={() => setStep('stake')} className="btn-brutal w-full">
              LOCK IT IN: {selfScore}/10 →
            </button>
          </div>
        )}

        {/* Step 3: Stake */}
        {step === 'stake' && selectedCategory && (
          <div>
            <button onClick={() => setStep('score')} className="text-white/40 text-sm mb-6 hover:text-accent transition-colors font-mono">
              ← back
            </button>
            <h1 className="text-4xl font-black text-white mb-1 uppercase tracking-tight">
              PUT YOUR<br />MONEY ON IT
            </h1>
            <p className="text-white/40 mb-8 font-mono text-sm">
              if friends say your {selectedCategory.label.toLowerCase()} is way off (gap ≥ 3), you lose this.
            </p>

            <div className="grid grid-cols-2 gap-3 mb-6">
              {STAKE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setStakeStrk(opt.value)}
                  className={`py-4 rounded font-bold text-lg transition-all border-2 uppercase tracking-wide ${
                    stakeStrk === opt.value
                      ? 'bg-accent border-accent text-black'
                      : 'bg-brand-card border-white/20 text-white hover:border-accent/60'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 mb-8">
              <input
                type="number"
                min="0.1"
                step="0.1"
                value={stakeStrk}
                onChange={(e) => setStakeStrk(e.target.value)}
                placeholder="Custom amount"
                className="flex-1 bg-brand-card border-2 border-white/20 rounded px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:border-accent transition-colors font-mono"
              />
              <span className="text-white/50 font-mono text-sm font-bold">STRK</span>
            </div>

            <div className="border-2 border-yellow-500/30 bg-yellow-900/10 rounded p-4 mb-8">
              <div className="text-yellow-400 font-bold text-sm mb-1 uppercase tracking-wide">⚠️ Risk summary</div>
              <div className="text-white/50 text-sm font-mono">
                staking <span className="text-white font-bold">{stakeStrk} STRK</span> on a{' '}
                <span className="text-white font-bold">{selfScore}/10</span>.
                friends average ≤ {Math.max(0, selfScore - 3)} or ≥ {Math.min(10, selfScore + 3)} = you lose it.
              </div>
            </div>

            <button onClick={() => setStep('confirm')} className="btn-brutal w-full">
              STAKE {stakeStrk} STRK →
            </button>
          </div>
        )}

        {/* Step 4: Confirm */}
        {step === 'confirm' && selectedCategory && (
          <div>
            <button onClick={() => setStep('stake')} className="text-white/40 text-sm mb-6 hover:text-accent transition-colors font-mono">
              ← back
            </button>
            <h1 className="text-4xl font-black text-white mb-1 uppercase tracking-tight">
              READY TO POST?
            </h1>
            <p className="text-white/40 mb-8 font-mono text-sm">this is going on-chain. no take-backs.</p>

            <div className="brutalist-card p-6 mb-6">
              <div className="flex items-center gap-3 mb-4">
                <span className="text-4xl">{selectedCategory.emoji}</span>
                <div>
                  <div className="text-white font-black text-lg uppercase tracking-wide">{selectedCategory.label}</div>
                  <div className="text-white/40 text-sm font-mono">category</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-white/40 text-xs uppercase tracking-wider mb-1 font-mono">your score</div>
                  <div className="text-accent font-black text-4xl">{selfScore}<span className="text-white/40 text-xl">/10</span></div>
                </div>
                <div>
                  <div className="text-white/40 text-xs uppercase tracking-wider mb-1 font-mono">your stake</div>
                  <div className="text-accent font-black text-4xl">{stakeStrk}<span className="text-white/40 text-xl"> STRK</span></div>
                </div>
              </div>
            </div>

            {error && (
              <div className="border-2 border-red-500/50 bg-red-900/20 text-red-400 rounded p-4 mb-6 text-sm font-mono">
                {error}
              </div>
            )}

            {!isConnected ? (
              <button
                onClick={connect}
                disabled={connecting || !isReady}
                className="btn-brutal w-full mb-3"
              >
                {connecting ? 'CONNECTING...' : 'LOGIN TO CREATE'}
              </button>
            ) : (
              <button
                onClick={handleCreate}
                disabled={creating}
                className="btn-brutal w-full mb-3"
              >
                {creating ? (
                  <span className="flex items-center justify-center gap-3">
                    <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    CREATING ON STARKNET...
                  </span>
                ) : (
                  'CREATE POLL (APPROVE + DEPLOY)'
                )}
              </button>
            )}

            <p className="text-white/20 text-xs text-center font-mono">
              powered by starkzap • gasless via avnu paymaster
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
