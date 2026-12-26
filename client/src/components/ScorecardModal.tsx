import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MatchSnapshot } from '../types';

interface ScorecardModalProps {
  open: boolean;
  snapshot: MatchSnapshot | null;
  onClose: () => void;
}

export function ScorecardModal({ open, snapshot, onClose }: ScorecardModalProps) {
  const [tab, setTab] = useState<number>(1);

  useEffect(() => {
    if (open && snapshot) {
      setTab(snapshot.scoreboard.innings);
    }
  }, [open, snapshot?.scoreboard.innings]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const inn = snapshot?.inningsBreakdown.find((i) => i.innings === tab) ?? snapshot?.inningsBreakdown[0];

  return (
    <AnimatePresence>
      {open && snapshot && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="scorecard-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ y: 28, opacity: 0.85 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="thin-scroll max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border p-4 sm:rounded-2xl sm:p-5"
            style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)', boxShadow: 'var(--shadow)' }}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="scorecard-title" className="font-display text-lg font-extrabold" style={{ color: 'var(--ink)' }}>
                  Full Scorecard
                </h2>
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {snapshot.title} · {snapshot.totalBoundaries.fours} fours · {snapshot.totalBoundaries.sixes} sixes
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close full scorecard"
                className="rounded-lg p-1.5 transition hover:opacity-80"
                style={{ color: 'var(--ink-muted)', background: 'var(--surface-subtle)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Innings switcher */}
            <div className="mt-4 flex gap-2">
              {snapshot.inningsBreakdown.map((item) => {
                const active = item.innings === (inn?.innings ?? 1);
                return (
                  <button
                    key={item.innings}
                    type="button"
                    onClick={() => setTab(item.innings)}
                    className="flex-1 rounded-xl border px-3 py-2 text-left transition"
                    style={{
                      background: active ? 'var(--accent)' : 'var(--surface-subtle)',
                      color: active ? 'var(--accent-ink)' : 'var(--ink)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                    }}
                  >
                    <div className="text-[10px] font-bold uppercase tracking-wider opacity-80">
                      Innings {item.innings}
                    </div>
                    <div className="font-display text-sm font-extrabold">
                      {item.battingTeam}{' '}
                      <span className="font-mono-num">
                        {item.runs}/{item.wickets} ({item.overs})
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {inn && (
              <div className="mt-4 space-y-5">
                {/* Batting Table */}
                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                    Batting · {inn.battingTeam}
                  </h3>
                  <div className="overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--border)' }}>
                    <table className="w-full text-left text-xs">
                      <thead style={{ background: 'var(--surface-subtle)', color: 'var(--ink-faint)' }}>
                        <tr>
                          <th className="px-3 py-2 font-semibold">Batter</th>
                          <th className="px-2 py-2 text-right font-semibold">R</th>
                          <th className="px-2 py-2 text-right font-semibold">B</th>
                          <th className="px-2 py-2 text-right font-semibold">4s</th>
                          <th className="px-2 py-2 text-right font-semibold">6s</th>
                          <th className="px-3 py-2 text-right font-semibold">SR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                        {inn.battingCard.map((bat) => (
                          <tr key={bat.name}>
                            <td className="px-3 py-2">
                              <div className="font-semibold" style={{ color: 'var(--ink)' }}>
                                {bat.name}
                                {!bat.isOut && (
                                  <span className="ml-1 font-bold" style={{ color: 'var(--accent)' }}>*</span>
                                )}
                              </div>
                              <div className="text-[10px]" style={{ color: 'var(--ink-faint)' }}>
                                {bat.isOut ? bat.dismissal : 'not out'}
                              </div>
                            </td>
                            <td className="px-2 py-2 text-right font-mono-num font-bold" style={{ color: 'var(--ink)' }}>
                              {bat.runs}
                            </td>
                            <td className="px-2 py-2 text-right font-mono-num" style={{ color: 'var(--ink-muted)' }}>
                              {bat.balls}
                            </td>
                            <td className="px-2 py-2 text-right font-mono-num" style={{ color: 'var(--ink-muted)' }}>
                              {bat.fours}
                            </td>
                            <td className="px-2 py-2 text-right font-mono-num" style={{ color: 'var(--ink-muted)' }}>
                              {bat.sixes}
                            </td>
                            <td className="px-3 py-2 text-right font-mono-num" style={{ color: 'var(--ink-muted)' }}>
                              {bat.strikeRate.toFixed(1)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="mt-1.5 flex justify-between px-1 text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                    <span>Extras: <strong className="font-mono-num">{inn.extras}</strong></span>
                    <span>RR: <strong className="font-mono-num">{inn.runRate.toFixed(2)}</strong> · Dots: <strong className="font-mono-num">{inn.dots}</strong></span>
                  </div>
                </div>

                {/* Bowling Table */}
                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                    Bowling · {inn.bowlingTeam}
                  </h3>
                  <div className="overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--border)' }}>
                    <table className="w-full text-left text-xs">
                      <thead style={{ background: 'var(--surface-subtle)', color: 'var(--ink-faint)' }}>
                        <tr>
                          <th className="px-3 py-2 font-semibold">Bowler</th>
                          <th className="px-2 py-2 text-right font-semibold">O</th>
                          <th className="px-2 py-2 text-right font-semibold">R</th>
                          <th className="px-2 py-2 text-right font-semibold">W</th>
                          <th className="px-3 py-2 text-right font-semibold">ECON</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                        {inn.bowlingCard.map((bowl) => (
                          <tr key={bowl.name}>
                            <td className="px-3 py-2 font-semibold" style={{ color: 'var(--ink)' }}>
                              {bowl.name}
                            </td>
                            <td className="px-2 py-2 text-right font-mono-num" style={{ color: 'var(--ink-muted)' }}>
                              {bowl.overs}
                            </td>
                            <td className="px-2 py-2 text-right font-mono-num" style={{ color: 'var(--ink-muted)' }}>
                              {bowl.runs}
                            </td>
                            <td className="px-2 py-2 text-right font-mono-num font-bold" style={{ color: bowl.wickets > 0 ? 'var(--wicket)' : 'var(--ink)' }}>
                              {bowl.wickets}
                            </td>
                            <td className="px-3 py-2 text-right font-mono-num" style={{ color: 'var(--ink-muted)' }}>
                              {bowl.economy.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Fall of Wickets */}
                {inn.fallOfWickets.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                      Fall of Wickets
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {inn.fallOfWickets.map((f) => (
                        <span
                          key={`${f.innings}-${f.wicketNumber}`}
                          className="rounded-lg border px-2.5 py-1 font-mono-num text-[11px]"
                          style={{
                            background: 'var(--wicket-soft)',
                            borderColor: 'rgba(229, 72, 77, 0.35)',
                            color: 'var(--ink)',
                          }}
                        >
                          <strong style={{ color: 'var(--wicket)' }}>
                            {f.wicketNumber}-{f.score}
                          </strong>{' '}
                          ({f.batter.split(' ')[0]}, {f.overs})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
