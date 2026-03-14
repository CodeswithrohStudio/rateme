import Link from 'next/link';
import { fetchPollCount } from '@/lib/contract';

export const revalidate = 30;

export default async function HomePage() {
  const pollCount = await fetchPollCount().catch(() => 0);

  return (
    <div className="min-h-screen flex flex-col bg-brand-dark">
      {/* Nav */}
      <nav className="flex items-center justify-between px-6 py-4 border-b-2 border-white/10">
        <div className="flex items-center gap-2">
          <span className="font-black text-xl text-white tracking-tighter">RATEME</span>
          <span className="text-accent font-black">💸</span>
        </div>
        <div className="flex items-center gap-4">
          {pollCount > 0 && (
            <span className="text-sm text-white/30 font-mono">{pollCount} polls</span>
          )}
          <Link href="/create" className="btn-brutal-sm">
            CREATE POLL
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
        <div className="max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 border border-white/20 text-white/50 text-xs font-mono px-4 py-2 rounded-full mb-8 uppercase tracking-widest">
            built on starknet with starkzap
          </div>

          <h1 className="text-6xl md:text-8xl font-black leading-none mb-6 uppercase tracking-tight">
            <span className="text-white">PUT YOUR</span>
            <br />
            <span className="text-accent">MONEY</span>
            <br />
            <span className="text-white">ON IT.</span>
          </h1>

          <p className="text-white/50 text-lg mt-2 mb-10 max-w-lg mx-auto font-mono leading-relaxed">
            stake STRK on your self-score. friends rate you anonymously.
            if you're delusional, they win. the meme card reveals all.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/create" className="btn-brutal text-lg px-10 py-4 w-full sm:w-auto">
              CREATE A POLL →
            </Link>
            <a href="#how-it-works" className="text-white/40 hover:text-accent transition-colors font-mono text-sm">
              how it works ↓
            </a>
          </div>
        </div>

        {/* Category pills */}
        <div className="flex flex-wrap justify-center gap-2 mt-16 max-w-xl">
          {['🔥 Rizz', '😂 Funny', '👑 Main Character', '👗 Fashion', '🤪 Delulu Level', '💪 Gym Progress'].map(
            (tag) => (
              <span
                key={tag}
                className="border border-white/10 text-white/50 text-sm px-4 py-2 rounded-full font-mono"
              >
                {tag}
              </span>
            ),
          )}
        </div>
      </main>

      {/* How it works */}
      <section id="how-it-works" className="px-6 py-20 border-t-2 border-white/10">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-4xl font-black text-center text-white mb-12 uppercase tracking-tight">
            HOW IT <span className="text-accent">WORKS</span>
          </h2>
          <div className="grid md:grid-cols-3 gap-4">
            {[
              {
                step: '01',
                emoji: '🎯',
                title: 'SELF-SCORE & STAKE',
                desc: 'Pick a category. Give yourself a score out of 10. Stake STRK to back it. Confidence costs money.',
              },
              {
                step: '02',
                emoji: '👥',
                title: 'FRIENDS RATE YOU',
                desc: 'Share the link. Friends login, stake 1 STRK, and rate you anonymously. Money makes people honest.',
              },
              {
                step: '03',
                emoji: '📱',
                title: 'THE REVEAL DROPS',
                desc: "Close the poll. Gap ≥ 3? DELUSIONAL — you lose your stake. Accurate raters win. Screenshot the card.",
              },
            ].map(({ step, emoji, title, desc }) => (
              <div key={step} className="brutalist-card p-6">
                <div className="text-accent font-black text-5xl mb-3 font-mono">{step}</div>
                <div className="text-3xl mb-3">{emoji}</div>
                <h3 className="text-white font-black text-sm uppercase tracking-widest mb-2">{title}</h3>
                <p className="text-white/40 text-sm leading-relaxed font-mono">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Stakes explainer */}
      <section className="px-6 py-14 border-t-2 border-white/10">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-3xl font-black text-white mb-4 uppercase tracking-tight">
            SKIN IN THE GAME
          </h2>
          <p className="text-white/40 leading-relaxed mb-8 font-mono text-sm">
            anonymous rating apps break because ratings are consequence-free.
            rateme introduces financial stakes — honest rating is the dominant strategy.
          </p>
          <div className="grid sm:grid-cols-2 gap-4 text-left">
            <div className="border-2 border-green-500/30 bg-green-900/10 rounded p-4">
              <div className="text-green-400 font-black mb-1 text-sm uppercase tracking-wide">✓ GAP &lt; 3 (BASED)</div>
              <div className="text-white/50 text-sm font-mono">creator gets stake back. accurate raters keep theirs.</div>
            </div>
            <div className="border-2 border-red-500/30 bg-red-900/10 rounded p-4">
              <div className="text-red-400 font-black mb-1 text-sm uppercase tracking-wide">✗ GAP ≥ 3 (DELUSIONAL)</div>
              <div className="text-white/50 text-sm font-mono">creator loses stake to accurate raters. outliers also lose.</div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 py-16 border-t-2 border-white/10 text-center">
        <h2 className="text-5xl font-black text-white mb-4 uppercase tracking-tight">
          FIND OUT<br /><span className="text-accent">THE TRUTH.</span>
        </h2>
        <p className="text-white/40 mb-8 font-mono text-sm">create a poll. share the link. brace yourself.</p>
        <Link href="/create" className="btn-brutal text-lg px-10 py-4 inline-block">
          RATE ME OR PAY ME →
        </Link>
      </section>

      {/* Footer */}
      <footer className="px-6 py-6 border-t-2 border-white/10 flex items-center justify-between text-white/20 text-xs font-mono">
        <div className="font-bold">RATEME 💸</div>
        <div>built with starkzap on starknet • gasless via avnu</div>
      </footer>
    </div>
  );
}
