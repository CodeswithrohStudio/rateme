'use client';

import { useRef, useCallback } from 'react';
import type { PollResult, CategoryId } from '@/lib/types';
import { CATEGORIES } from '@/lib/types';

interface MemeCardProps {
  result: PollResult;
  category: CategoryId;
  pollId: string;
}

const VERDICTS = {
  delusional: {
    label: 'DELUSIONAL',
    emoji: '🤡',
    color: 'from-red-600 to-orange-500',
    tagline: "Your friends don't think so.",
    bg: 'from-red-950 to-orange-950',
  },
  based: {
    label: 'BASED',
    emoji: '💅',
    color: 'from-emerald-500 to-teal-400',
    tagline: "You know yourself.",
    bg: 'from-emerald-950 to-teal-950',
  },
} as const;

export function MemeCard({ result, category, pollId }: MemeCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  const cat = CATEGORIES.find((c) => c.id === category)!;
  const verdict = result.isDelusional ? VERDICTS.delusional : VERDICTS.based;

  const handleShare = useCallback(async () => {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || window.location.origin;
    const shareUrl = `${appUrl}/result/${pollId}`;
    const shareText = `I got rated ${result.avgScore}/10 for ${cat.label} ${cat.emoji} on RateMe (I said ${result.selfScore}/10). Gap: ${result.gap} — ${result.isDelusional ? 'DELUSIONAL 🤡' : 'BASED 💅'}\n\n${shareUrl}`;

    if (navigator.share) {
      try {
        await navigator.share({ text: shareText, url: shareUrl });
        return;
      } catch {}
    }
    await navigator.clipboard.writeText(shareText);
    alert('Copied to clipboard! Post it to your story 📸');
  }, [result, cat, pollId]);

  const handleDownload = useCallback(async () => {
    const { default: html2canvas } = await import('html2canvas');
    if (!cardRef.current) return;
    const canvas = await html2canvas(cardRef.current, {
      backgroundColor: null,
      scale: 2,
    });
    const link = document.createElement('a');
    link.download = `rateme-${category}-result.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }, [category]);

  return (
    <div className="flex flex-col items-center gap-6">
      {/* The meme card itself */}
      <div
        ref={cardRef}
        className={`meme-card w-full max-w-sm bg-gradient-to-br ${verdict.bg} border border-white/10 rounded-2xl p-6 text-center shadow-2xl`}
        style={{ minWidth: 320 }}
      >
        {/* Header */}
        <div className="flex items-center justify-center gap-2 mb-4">
          <span className="text-3xl">{cat.emoji}</span>
          <div>
            <div className="text-white/60 text-xs uppercase tracking-widest font-bold">
              {cat.label} Check
            </div>
            <div className="text-white/40 text-xs">RateMe on Starknet</div>
          </div>
          <span className="text-3xl">{cat.emoji}</span>
        </div>

        {/* Divider */}
        <div className="h-px bg-white/10 mb-5" />

        {/* Scores */}
        <div className="grid grid-cols-2 gap-4 mb-5">
          <div className="bg-white/5 rounded-xl p-4">
            <div className="text-white/50 text-xs uppercase tracking-wider mb-1">You said</div>
            <div className="text-white font-black text-4xl">{result.selfScore}</div>
            <div className="text-white/40 text-xs">/ 10</div>
          </div>
          <div className="bg-white/5 rounded-xl p-4">
            <div className="text-white/50 text-xs uppercase tracking-wider mb-1">Friends said</div>
            <div className="text-white font-black text-4xl">{result.avgScore}</div>
            <div className="text-white/40 text-xs">/ 10</div>
          </div>
        </div>

        {/* Gap */}
        <div className="mb-5">
          <div className="text-white/50 text-xs uppercase tracking-wider mb-1">Reality Gap</div>
          <div
            className={`font-black text-6xl bg-gradient-to-r ${verdict.color} bg-clip-text text-transparent`}
          >
            {result.gap}
          </div>
          <div className="text-white/40 text-xs">points off</div>
        </div>

        {/* Verdict */}
        <div
          className={`bg-gradient-to-r ${verdict.color} rounded-xl p-4 text-white`}
        >
          <div className="font-black text-2xl tracking-wider">
            {verdict.emoji} {verdict.label}
          </div>
          <div className="text-white/80 text-sm mt-1">{verdict.tagline}</div>
        </div>

        {/* Footer */}
        <div className="mt-4 text-white/30 text-xs">
          rateme.starknet • Powered by StarkZap
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex gap-3 w-full max-w-sm">
        <button
          onClick={handleShare}
          className="flex-1 btn-glow text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
          </svg>
          Share to Story
        </button>
        <button
          onClick={handleDownload}
          className="bg-brand-card border border-brand-border text-white font-semibold py-3 px-4 rounded-xl hover:border-purple-500 transition-colors flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Save
        </button>
      </div>
    </div>
  );
}
