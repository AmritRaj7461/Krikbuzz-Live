import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { ToastNotice } from '../hooks/useMatchStream';

interface LiveToastProps {
  toast: ToastNotice | null;
  onDismiss: (muteBallPopups?: boolean) => void;
}

const TOAST_THEME = {
  six: {
    kicker: 'Maximum · Over the rope',
    stamp: '6',
    bg: 'linear-gradient(135deg, #241902 0%, #3E2A00 58%, #593B00 100%)',
    accent: '#FFC928',
    accentSoft: 'rgba(255, 201, 40, 0.18)',
    border: 'rgba(255, 201, 40, 0.55)',
    glow: '0 14px 38px rgba(0, 0, 0, 0.48), 0 0 24px rgba(255, 201, 40, 0.2)',
    titleColor: '#FFFFFF',
    bodyColor: '#FDE68A',
  },
  wicket: {
    kicker: 'Wicket · Out!',
    stamp: 'W',
    bg: 'linear-gradient(135deg, #26070B 0%, #4E0D16 62%, #6E1320 100%)',
    accent: '#FF4D5A',
    accentSoft: 'rgba(255, 77, 90, 0.2)',
    border: 'rgba(255, 77, 90, 0.6)',
    glow: '0 14px 38px rgba(0, 0, 0, 0.5), 0 0 24px rgba(255, 77, 90, 0.22)',
    titleColor: '#FFFFFF',
    bodyColor: '#FECDD3',
  },
  prediction: {
    kicker: 'Prediction Lab · Live',
    stamp: '★',
    bg: 'linear-gradient(135deg, #072235 0%, #0D3A52 62%, #115058 100%)',
    accent: '#B9F12F',
    accentSoft: 'rgba(185, 241, 47, 0.18)',
    border: 'rgba(185, 241, 47, 0.5)',
    glow: '0 14px 38px rgba(0, 0, 0, 0.45), 0 0 20px rgba(185, 241, 47, 0.14)',
    titleColor: '#FFFFFF',
    bodyColor: '#DCE7EF',
  },
  info: {
    kicker: 'Match Update',
    stamp: 'i',
    bg: 'linear-gradient(135deg, #141920 0%, #1F2833 100%)',
    accent: '#34D399',
    accentSoft: 'rgba(52, 211, 153, 0.16)',
    border: 'rgba(52, 211, 153, 0.45)',
    glow: '0 14px 36px rgba(0, 0, 0, 0.44)',
    titleColor: '#FFFFFF',
    bodyColor: '#CBD5E1',
  },
} as const;

function SixToastArt() {
  return (
    <svg viewBox="0 0 56 56" className="h-11 w-11 shrink-0" aria-hidden="true">
      {/* Golden burst halo */}
      <circle cx="28" cy="28" r="26" fill="rgba(255,201,40,0.16)" />
      {/* Sparkle rays */}
      <path d="M40 9 L41.5 13 L45.5 14.5 L41.5 16 L40 20 L38.5 16 L34.5 14.5 L38.5 13 Z" fill="#FFE066" />
      <circle cx="14" cy="17" r="2" fill="#FFE066" opacity="0.9" />
      <circle cx="46" cy="28" r="1.6" fill="#FFC928" />
      {/* Boundary rope curve */}
      <path d="M7 42 Q28 34 49 42" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2" strokeLinecap="round" />
      {/* Soaring trajectory arc */}
      <path
        d="M9 38 Q22 10 38 19"
        fill="none"
        stroke="#FFC928"
        strokeWidth="2.8"
        strokeDasharray="4.5 3.5"
        strokeLinecap="round"
      />
      {/* Glowing leather cricket ball launching over the rope */}
      <circle cx="38" cy="20" r="8.5" fill="#FFC928" stroke="#FFF3BF" strokeWidth="1.4" />
      <path d="M33 14 C36.5 18.5, 36.5 21.5, 33 26" fill="none" stroke="#4A2E00" strokeWidth="1.5" strokeDasharray="2 1.8" />
      {/* Mini willow bat swing silhouette at bottom-left */}
      <g transform="translate(14 39) rotate(-42)">
        <rect x="-1.6" y="-8" width="3.2" height="7" rx="1" fill="#FDE68A" />
        <rect x="-3.4" y="-1.5" width="6.8" height="12" rx="1.8" fill="#E3BE8D" stroke="#A67C52" strokeWidth="0.9" />
      </g>
    </svg>
  );
}

function WicketToastArt() {
  return (
    <svg viewBox="0 0 56 56" className="h-11 w-11 shrink-0" aria-hidden="true">
      {/* Crimson impact halo */}
      <circle cx="28" cy="28" r="26" fill="rgba(255,77,90,0.2)" />
      {/* Ground crease */}
      <ellipse cx="28" cy="46" rx="18" ry="3.2" fill="rgba(0,0,0,0.35)" />
      {/* Shattered stumps — outer ones flying outward! */}
      <g transform="rotate(-18 18 44)">
        <rect x="15.5" y="18" width="4.6" height="27" rx="2" fill="#F5DFC2" />
      </g>
      <rect x="25.7" y="17" width="4.6" height="28" rx="2" fill="#F9E9D2" />
      <g transform="rotate(20 38 44)">
        <rect x="35.5" y="18" width="4.6" height="27" rx="2" fill="#E9CFAF" />
      </g>
      {/* Flying bails */}
      <g transform="translate(14 11) rotate(-32)">
        <rect x="0" y="0" width="11" height="3.2" rx="1.5" fill="#FF4D5A" />
      </g>
      <g transform="translate(33 9) rotate(28)">
        <rect x="0" y="0" width="11" height="3.2" rx="1.5" fill="#FF8A93" />
      </g>
      {/* Impact cherry ball */}
      <circle cx="28" cy="31" r="6.8" fill="#FF3B4A" stroke="#FFFFFF" strokeWidth="1.2" />
      <path d="M24 26 C26.5 29.5, 26.5 32.5, 24 36" fill="none" stroke="#FFFFFF" strokeWidth="1.2" strokeDasharray="1.8 1.5" />
    </svg>
  );
}

function PredictionToastArt() {
  return (
    <svg viewBox="0 0 56 56" className="h-11 w-11 shrink-0" aria-hidden="true">
      <circle cx="28" cy="28" r="26" fill="rgba(185,241,47,0.16)" />
      {/* Mini trophy */}
      <path d="M18 16 C11 16, 11 27, 19 27" fill="none" stroke="#B9F12F" strokeWidth="3" strokeLinecap="round" />
      <path d="M38 16 C45 16, 45 27, 37 27" fill="none" stroke="#B9F12F" strokeWidth="3" strokeLinecap="round" />
      <path d="M17 13 H39 V23 C39 30, 34 34, 28 34 C22 34, 17 30, 17 23 Z" fill="#B9F12F" />
      <polygon points="28,17 29.4,20.5 33,20.8 30.2,23.2 31.1,26.8 28,24.8 24.9,26.8 25.8,23.2 23,20.8 26.6,20.5" fill="#072235" />
      <rect x="25" y="34" width="6" height="6" rx="1" fill="#9ED420" />
      <rect x="19" y="39.5" width="18" height="4.5" rx="2" fill="#B9F12F" />
    </svg>
  );
}

function InfoToastArt() {
  return (
    <svg viewBox="0 0 56 56" className="h-11 w-11 shrink-0" aria-hidden="true">
      <circle cx="28" cy="28" r="26" fill="rgba(52,211,153,0.16)" />
      <circle cx="28" cy="28" r="14" fill="#34D399" stroke="#FFFFFF" strokeWidth="1.2" />
      <path d="M21 17 C26 24, 26 32, 21 39" fill="none" stroke="#064E3B" strokeWidth="2" strokeDasharray="3 2.5" />
      <path d="M35 17 C30 24, 30 32, 35 39" fill="none" stroke="#064E3B" strokeWidth="2" strokeDasharray="3 2.5" />
    </svg>
  );
}

export function LiveToast({ toast, onDismiss }: LiveToastProps) {
  return (
    <AnimatePresence>
      {toast && (() => {
        const meta = TOAST_THEME[toast.kind];
        return (
          <motion.div
            key={toast.id}
            initial={{ y: 28, opacity: 0, scale: 0.94 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 20, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            role="status"
            aria-live={toast.kind === 'wicket' ? 'assertive' : 'polite'}
            className="fixed bottom-[86px] left-1/2 z-40 w-[calc(100%-24px)] max-w-[390px] -translate-x-1/2 overflow-hidden rounded-2xl lg:bottom-5"
            style={{
              background: meta.bg,
              boxShadow: `${meta.glow}, inset 0 0 0 1px ${meta.border}`,
            }}
          >
            {/* Subtle diagonal stadium speed sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-6 -top-8 h-28 w-28 rounded-full opacity-20 blur-xl"
              style={{ background: meta.accent }}
            />

            <div className="relative flex items-center gap-3 px-3.5 py-3">
              {/* Custom Cricket Illustration */}
              <motion.div
                initial={{ rotate: toast.kind === 'wicket' ? -14 : -10, scale: 0.7 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 520, damping: 18, delay: 0.04 }}
              >
                {toast.kind === 'six' ? (
                  <SixToastArt />
                ) : toast.kind === 'wicket' ? (
                  <WicketToastArt />
                ) : toast.kind === 'prediction' ? (
                  <PredictionToastArt />
                ) : (
                  <InfoToastArt />
                )}
              </motion.div>

              {/* Broadcast Typography */}
              <div className="min-w-0 flex-1">
                <div
                  className="font-mono-num text-[9.5px] font-bold uppercase tracking-[0.16em]"
                  style={{ color: meta.accent }}
                >
                  {meta.kicker}
                </div>
                <div
                  className="mt-0.5 truncate font-display text-[19px] font-extrabold leading-tight tracking-wide"
                  style={{ color: meta.titleColor }}
                >
                  {toast.title}
                </div>
                <div
                  className="mt-0.5 truncate text-[11.5px] font-medium"
                  style={{ color: meta.bodyColor }}
                >
                  {toast.body}
                </div>
              </div>

              {/* Right-side angled stamp badge + dismiss */}
              <div className="flex shrink-0 flex-col items-end gap-1">
                <button
                  type="button"
                  onClick={() =>
                    onDismiss(toast.kind === 'six' || toast.kind === 'wicket')
                  }
                  title={
                    toast.kind === 'six' || toast.kind === 'wicket'
                      ? 'Close and pause match popups for this session'
                      : 'Dismiss notification'
                  }
                  aria-label={
                    toast.kind === 'six' || toast.kind === 'wicket'
                      ? 'Close and pause match popups for this session'
                      : 'Dismiss notification'
                  }
                  className="-mr-1 -mt-1 rounded-full p-1 text-white/60 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                <span
                  aria-hidden="true"
                  className="inline-flex h-8 w-8 -rotate-6 items-center justify-center rounded-xl font-display text-lg font-extrabold shadow-inner"
                  style={{
                    background: meta.accentSoft,
                    color: meta.accent,
                    boxShadow: `inset 0 0 0 1px ${meta.border}`,
                  }}
                >
                  {meta.stamp}
                </span>
              </div>
            </div>

            {/* 4.2s animated auto-dismiss drain bar */}
            <motion.div
              key={`bar-${toast.id}`}
              aria-hidden="true"
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: 4.2, ease: 'linear' }}
              className="h-[3px] w-full origin-left"
              style={{ background: meta.accent }}
            />
          </motion.div>
        );
      })()}
    </AnimatePresence>
  );
}
