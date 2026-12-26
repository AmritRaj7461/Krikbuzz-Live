import { AnimatePresence, motion } from 'framer-motion';

interface EventBurstProps {
  event: 'wicket' | 'six' | 'four' | null;
}

const META = {
  wicket: { text: 'WICKET!', sub: 'OUT', bg: '#E5484D', fg: '#FFFFFF' },
  six: { text: 'MAXIMUM · 6', sub: 'OVER THE ROPE', bg: '#B9F12F', fg: '#0B2536' },
  four: { text: 'FOUR!', sub: 'BOUNDARY', bg: '#2ECC71', fg: '#052217' },
} as const;

export function EventBurst({ event }: EventBurstProps) {
  return (
    <AnimatePresence>
      {event && (
        <motion.div
          key={event}
          aria-hidden="true"
          initial={{ scale: 0.75, opacity: 0, y: -10 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 1.06, opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none absolute right-3 top-10 z-10 rounded-xl px-3 py-1 text-right shadow-lg sm:right-5 sm:top-11 sm:px-3.5 sm:py-1.5"
          style={{ background: META[event].bg, color: META[event].fg }}
        >
          <div className="font-display text-sm font-extrabold tracking-tight sm:text-base">
            {META[event].text}
          </div>
          <div className="text-[9px] font-bold uppercase tracking-[0.18em] opacity-80">
            {META[event].sub}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
