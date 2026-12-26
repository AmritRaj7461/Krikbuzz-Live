import { AnimatePresence, motion } from 'framer-motion';
import { useEffect } from 'react';
import { HeroCricketMark } from './CricketArt';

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
            background: '#14161A',
            color: '#F4F5F2',
          }}
        >
          {/* Full-bleed bespoke cricket stadium illustration */}
          <img
            src="/stadium-banner.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-50"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 42%, rgba(20, 22, 26, 0.45) 0%, rgba(12, 14, 17, 0.9) 78%)',
            }}
          />

          {/* Illustrated leather cricket ball + stumps emblem */}
          <motion.div
            initial={{ scale: 0.72, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-[1] mb-4"
          >
            <HeroCricketMark className="h-28 w-28 drop-shadow-[0_14px_30px_rgba(0,0,0,0.55)]" />
            <span
              className="live-pulse absolute right-3 top-2 h-4 w-4 rounded-full border-2"
              style={{ background: '#FFC928', borderColor: '#14161A' }}
            />
          </motion.div>

          {/* Wordmark */}
          <motion.div
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1, duration: 0.35 }}
            className="relative z-[1] text-center"
          >
            <h1 className="font-display text-4xl font-extrabold tracking-wide text-[#F4F5F2] drop-shadow-md sm:text-5xl">
              Krikbuzz{' '}
              <span style={{ color: '#FFC928' }}>Live</span>
            </h1>
            <p className="mt-1.5 text-xs font-medium uppercase tracking-[0.22em] text-[#DCE0DC]">
              Mumbai Tide vs Bengaluru Volt
            </p>
          </motion.div>

          {/* Live sync progress rail */}
          <div className="relative z-[1] mt-7 w-56 max-w-full">
            <div className="h-1 w-full overflow-hidden rounded-full bg-white/15">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: ready ? '0%' : '-20%' }}
                transition={{ duration: ready ? 0.35 : 1.0, ease: [0.22, 1, 0.36, 1] }}
                className="h-full w-full rounded-full"
                style={{ background: '#FFC928' }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-[#DCE0DC]">
              <span>{ready ? 'Stream locked · entering pitch' : 'Connecting to live pitch…'}</span>
              <span className="opacity-75">Tap to skip</span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
