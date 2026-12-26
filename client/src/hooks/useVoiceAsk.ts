import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechResultAlternative {
  transcript: string;
}

interface SpeechResultItem {
  isFinal?: boolean;
  0: SpeechResultAlternative;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechResultItem>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const SILENCE_DEBOUNCE_MS = 1400; // Wait 1.4s after last word before submitting

interface UseVoiceAskOptions {
  onInterimTranscript?: (text: string) => void;
  onFinalTranscript: (text: string) => void;
  silenceMs?: number;
}

export function useVoiceAsk(
  onFinalOrOptions: ((text: string) => void) | UseVoiceAskOptions,
) {
  const options: UseVoiceAskOptions =
    typeof onFinalOrOptions === 'function'
      ? { onFinalTranscript: onFinalOrOptions }
      : onFinalOrOptions;

  const silenceMs = options.silenceMs ?? SILENCE_DEBOUNCE_MS;

  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const latestTranscriptRef = useRef('');
  const submittedRef = useRef(false);
  const onFinalRef = useRef(options.onFinalTranscript);
  const onInterimRef = useRef(options.onInterimTranscript);

  onFinalRef.current = options.onFinalTranscript;
  onInterimRef.current = options.onInterimTranscript;

  const supported = typeof window !== 'undefined' && getSpeechCtor() !== null;

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const commitAndStop = useCallback(() => {
    clearSilenceTimer();
    const rec = recRef.current;
    recRef.current = null;
    try {
      rec?.stop();
    } catch {
      // ignore
    }
    setListening(false);

    const text = latestTranscriptRef.current.trim();
    if (text && !submittedRef.current) {
      submittedRef.current = true;
      latestTranscriptRef.current = '';
      onFinalRef.current(text);
    }
  }, [clearSilenceTimer]);

  const stop = useCallback(() => {
    commitAndStop();
  }, [commitAndStop]);

  const start = useCallback(() => {
    setError(null);
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setError('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    // Cancel any previous session cleanly
    clearSilenceTimer();
    if (recRef.current) {
      try {
        recRef.current.stop();
      } catch {
        // ignore
      }
      recRef.current = null;
    }

    latestTranscriptRef.current = '';
    submittedRef.current = false;

    try {
      const rec = new Ctor();
      rec.lang = 'en-IN';
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        if (submittedRef.current) return;

        let combined = '';
        for (let i = 0; i < event.results.length; i += 1) {
          const chunk = event.results[i]?.[0]?.transcript ?? '';
          combined += chunk;
        }
        const cleaned = combined.replace(/\s+/g, ' ').trim();
        if (!cleaned) return;

        latestTranscriptRef.current = cleaned;
        onInterimRef.current?.(cleaned);

        // Reset silence debounce timer on every word so the full sentence finishes
        clearSilenceTimer();
        silenceTimerRef.current = window.setTimeout(() => {
          commitAndStop();
        }, silenceMs);
      };

      rec.onerror = (event) => {
        // Ignore harmless abort/no-speech events
        if (event.error === 'aborted') {
          setListening(false);
          return;
        }
        if (event.error === 'no-speech') {
          if (latestTranscriptRef.current.trim()) {
            commitAndStop();
          } else {
            clearSilenceTimer();
            setListening(false);
          }
          return;
        }
        clearSilenceTimer();
        setError(
          event.error === 'not-allowed'
            ? 'Microphone permission denied.'
            : `Voice error: ${event.error ?? 'unknown'}`,
        );
        setListening(false);
      };

      rec.onend = () => {
        clearSilenceTimer();
        recRef.current = null;
        setListening(false);
        // Submit once if recognition ended naturally after capturing speech
        const text = latestTranscriptRef.current.trim();
        if (text && !submittedRef.current) {
          submittedRef.current = true;
          latestTranscriptRef.current = '';
          onFinalRef.current(text);
        }
      };

      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setError('Could not start microphone.');
      setListening(false);
    }
  }, [clearSilenceTimer, commitAndStop, silenceMs]);

  useEffect(() => {
    return () => {
      clearSilenceTimer();
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      recRef.current = null;
    };
  }, [clearSilenceTimer]);

  return { supported, listening, error, start, stop };
}
