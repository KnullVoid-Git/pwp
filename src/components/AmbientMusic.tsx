import { useEffect, useRef } from "react";

export interface AmbientMusicProps {
  muted: boolean;
  paused?: boolean;
}

const TARGET_VOLUME = 0.26;
const FADE_DURATION_MS = 1400;

export function AmbientMusic({ muted, paused = false }: AmbientMusicProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeRafRef = useRef<number | null>(null);
  const hasInteractedRef = useRef(false);
  const mutedRef = useRef(muted);
  const pausedRef = useRef(paused);

  mutedRef.current = muted;
  pausedRef.current = paused;

  const cancelFade = () => {
    if (fadeRafRef.current !== null) {
      window.cancelAnimationFrame(fadeRafRef.current);
      fadeRafRef.current = null;
    }
  };

  const fadeTo = (target: number, onComplete?: () => void) => {
    const audio = audioRef.current;
    if (!audio) return;

    cancelFade();
    const startVol = audio.volume;
    const startTime = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / FADE_DURATION_MS);
      // Smooth ease-out curve
      const eased = 1 - Math.pow(1 - progress, 2);
      audio.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * eased));

      if (progress < 1) {
        fadeRafRef.current = window.requestAnimationFrame(step);
      } else {
        fadeRafRef.current = null;
        onComplete?.();
      }
    };

    fadeRafRef.current = window.requestAnimationFrame(step);
  };

  const syncPlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;

    const shouldPlay =
      hasInteractedRef.current &&
      !mutedRef.current &&
      !pausedRef.current &&
      !document.hidden;

    if (shouldPlay) {
      if (audio.paused) {
        audio.volume = 0;
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === "function") {
          playPromise
            .then(() => {
              if (!mutedRef.current && !pausedRef.current && !document.hidden) {
                fadeTo(TARGET_VOLUME);
              }
            })
            .catch(() => {
              // Autoplay blocked until next user gesture
            });
        } else {
          fadeTo(TARGET_VOLUME);
        }
      } else {
        fadeTo(TARGET_VOLUME);
      }
    } else if (!audio.paused) {
      fadeTo(0, () => {
        if (
          mutedRef.current ||
          pausedRef.current ||
          document.hidden ||
          !hasInteractedRef.current
        ) {
          audio.pause();
        }
      });
    }
  };

  // Start softly on first user gesture anywhere in the window
  useEffect(() => {
    const onFirstGesture = () => {
      hasInteractedRef.current = true;
      syncPlayback();
    };

    window.addEventListener("pointerdown", onFirstGesture, { once: true, passive: true });
    window.addEventListener("keydown", onFirstGesture, { once: true, passive: true });
    document.addEventListener("visibilitychange", syncPlayback);

    return () => {
      window.removeEventListener("pointerdown", onFirstGesture);
      window.removeEventListener("keydown", onFirstGesture);
      document.removeEventListener("visibilitychange", syncPlayback);
      cancelFade();
      audioRef.current?.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    syncPlayback();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [muted, paused]);

  return (
    <audio
      ref={audioRef}
      src="/ambient-music.mp3"
      loop
      preload="auto"
      aria-hidden="true"
    />
  );
}
