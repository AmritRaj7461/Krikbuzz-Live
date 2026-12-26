import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, ShieldCheck, StepForward } from 'lucide-react';
import { api } from '../lib/api';

interface AdminDrawerProps {
  matchId: string;
}

const OUTCOMES = ['0', '1', '2', '4', '6', 'W', 'wide', 'noball'] as const;

export function AdminDrawer({ matchId }: AdminDrawerProps) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [modEvents, setModEvents] = useState<
    Array<{ id: number; reason: string; source: string; snippet: string; created_at: string }>
  >([]);

  const loadModLog = () => {
    api
      .getModerationEvents(matchId)
      .then((res) => setModEvents(res.events))
      .catch(() => undefined);
  };

  useEffect(() => {
    loadModLog();
  }, [matchId]);

  const runAction = async (body: { action?: 'step' | 'start' | 'stop' | 'reset'; outcome?: string }) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await api.simulate(matchId, body);
      if (body.action === 'start') setMsg('Simulator resumed.');
      else if (body.action === 'stop') setMsg('Simulator paused.');
      else if (body.action === 'reset') setMsg('New demo match cycle started (seq kept rising).');
      else setMsg(`Bowled ${res.ball?.label ?? 'ball'} (seq #${res.ball?.seq}).`);
    } catch (err) {
      setMsg((err as Error).message || 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      className="space-y-4 rounded-2xl border p-4"
      style={{ background: 'var(--surface)', borderColor: 'var(--accent-border)' }}
      aria-label="Admin simulator controls"
    >
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 font-display text-sm font-bold" style={{ color: 'var(--accent)' }}>
          <ShieldCheck className="h-4 w-4" />
          Director Controls (Admin Only)
        </h2>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void runAction({ action: 'step' })}
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition hover:brightness-105 disabled:opacity-50"
          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          <StepForward className="h-3.5 w-3.5" />
          Bowl 1 ball
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void runAction({ action: 'start' })}
          className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold"
          style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
        >
          <Play className="h-3.5 w-3.5" /> Auto Start
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void runAction({ action: 'stop' })}
          className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold"
          style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
        >
          <Pause className="h-3.5 w-3.5" /> Pause
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void runAction({ action: 'reset' })}
          className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold"
          style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
        >
          <RotateCcw className="h-3.5 w-3.5" /> New Cycle
        </button>
      </div>

      <div>
        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
          Force Specific Delivery
        </div>
        <div className="flex flex-wrap gap-1.5">
          {OUTCOMES.map((o) => (
            <button
              key={o}
              type="button"
              disabled={busy}
              onClick={() => void runAction({ action: 'step', outcome: o })}
              className="rounded-lg border px-2.5 py-1.5 font-mono-num text-xs font-bold transition hover:opacity-90 disabled:opacity-50"
              style={{
                background: o === 'W' ? 'var(--wicket-soft)' : 'var(--surface-elevated)',
                borderColor: o === 'W' ? 'rgba(229,72,77,0.45)' : 'var(--border)',
                color: o === 'W' ? 'var(--wicket)' : 'var(--ink)',
              }}
            >
              {o}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <p className="rounded-lg px-3 py-2 text-xs font-medium" style={{ background: 'var(--surface-subtle)', color: 'var(--ink)' }}>
          {msg}
        </p>
      )}

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            Moderation Audit Log ({modEvents.length})
          </span>
          <button
            type="button"
            onClick={loadModLog}
            className="text-[11px] underline"
            style={{ color: 'var(--accent)' }}
          >
            Refresh
          </button>
        </div>
        {modEvents.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--ink-faint)' }}>No blocked chat messages yet.</p>
        ) : (
          <ul className="space-y-1.5">
            {modEvents.slice(0, 6).map((ev) => (
              <li
                key={ev.id}
                className="rounded-lg px-2.5 py-1.5 text-xs"
                style={{ background: 'var(--wicket-soft)', color: 'var(--ink)' }}
              >
                <div className="font-semibold" style={{ color: 'var(--wicket)' }}>
                  {ev.reason} <span className="font-normal opacity-75">({ev.source})</span>
                </div>
                <div className="truncate opacity-80">“{ev.snippet}”</div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
