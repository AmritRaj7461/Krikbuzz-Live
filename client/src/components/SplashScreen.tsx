import { AnimatePresence, motion } from 'framer-motion';
import { useEffect } from 'react';

interface SplashScreenProps {
  visible: boolean;
  ready: boolean;
  onDismiss: () => void;
}

/**
 * Branded floodlit match-centre splash screen.
 * Plays smoothly for ~1.3s on open (or until initial scorecard hydration finishes),
 * and can be skipped instantly via click/tap, Space, or Escape.
 */
export function SplashScreen({ visible, ready, onDismiss }: SplashScreenProps) {
  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, onDismiss]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-label="Loading Krikbuzz Live"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          onClick={onDismiss}
          className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden px-6 select-none"
          style={{
            background:
              'radial-gradient(90% 65% at 50% 0%, rgba(185, 241, 47, 0.16), transparent 60%), var(--bg-hero)',
            color: '#F2F0E9',
          }}
        >
          {/* Subtle stadium pitch line motif */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-44 opacity-15"
            style={{
              background:
                'linear-gradient(180deg, transparent 0%, rgba(185,241,47,0.3) 100%)',
            }}
          />

          {/* Spinning leather cricket ball seam emblem */}
          <motion.div
            initial={{ scale: 0.72, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="relative mb-6"
          >
            <motion.svg
              width="78"
              height="78"
              viewBox="0 0 128 128"
              animate={{ rotate: 360 }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'linear' }}
              className="drop-shadow-[0_14px_30px_rgba(0,0,0,0.45)]"
            >
              <circle cx="64" cy="64" r="52" fill="#E5484D" />
              <circle
                cx="64"
                cy="64"
                r="52"
                fill="none"
                stroke="rgba(255,255,255,0.2)"
                strokeWidth="2"
              />
              <path
                d="M36 22 C60 52, 60 76, 36 106"
                fill="none"
                stroke="#F2F0E9"
                strokeWidth="5"
                strokeDasharray="7 6"
                strokeLinecap="round"
              />
              <path
                d="M92 22 C68 52, 68 76, 92 106"
                fill="none"
                stroke="#F2F0E9"
                strokeWidth="5"
                strokeDasharray="7 6"
                strokeLinecap="round"
              />
            </motion.svg>
            <span
              className="live-pulse absolute -right-1 -top-1 h-4 w-4 rounded-full border-2"
              style={{ background: '#B9F12F', borderColor: '#0B3048' }}
            />
          </motion.div>

          {/* Wordmark */}
          <motion.div
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1, duration: 0.35 }}
            className="text-center"
          >
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#F2F0E9] sm:text-4xl">
              Krikbuzz{' '}
              <span style={{ color: '#B9F12F' }}>Live</span>
            </h1>
            <p className="mt-1.5 text-xs font-medium uppercase tracking-[0.22em] text-[#B6C7D4]">
              Mumbai Tide vs Bengaluru Volt
            </p>
          </motion.div>

          {/* Live sync progress rail */}
          <div className="mt-7 w-56 max-w-full">
            <div className="h-1 w-full overflow-hidden rounded-full bg-white/15">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: ready ? '0%' : '-20%' }}
                transition={{ duration: ready ? 0.35 : 1.0, ease: [0.22, 1, 0.36, 1] }}
                className="h-full w-full rounded-full"
                style={{ background: '#B9F12F' }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-[#90A8BA]">
              <span>{ready ? 'Stream locked · entering pitch' : 'Connecting to live pitch…'}</span>
              <span className="opacity-75">Tap to skip</span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
