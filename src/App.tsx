import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AmbientCanvas } from "./components/AmbientCanvas";
import { AmbientMusic } from "./components/AmbientMusic";
import { CalendarGrid } from "./components/CalendarGrid";
import { CalendarHeader } from "./components/CalendarHeader";
import { FinaleCinemaModal } from "./components/FinaleCinemaModal";
import { GatekeeperModal } from "./components/GatekeeperModal";
import { LetterModal } from "./components/LetterModal";
import { SakuraBackdrop } from "./components/SakuraBackdrop";
import { SnowmanDeskDrawer } from "./components/SnowmanDeskDrawer";
import { useCalendar } from "./context/CalendarProvider";
import { setAudioSettings, unlockAudio } from "./lib/sound";
import type { CalendarDayView, VisitorRole } from "./types/calendar";

export default function App() {
  const {
    isConvexConnected,
    isLoading,
    error,
    state,
    tribute,
    audio,
    toggleMute,
    authenticate,
    logout,
    togglePreviewMode,
    crossDay,
    updateDayMessage,
    uncrossDay,
    updateTribute,
  } = useCalendar();

  const [selectedDayNumber, setSelectedDayNumber] = useState<number | null>(null);
  const [isCrossing, setIsCrossing] = useState(false);
  const [isFinaleOpen, setIsFinaleOpen] = useState(false);
  const [isDeskOpen, setIsDeskOpen] = useState(false);
  const [isVisitorModalOpen, setIsVisitorModalOpen] = useState(false);
  const [isCinemaPlaying, setIsCinemaPlaying] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Sync persisted AudioSettings to Web Audio synthesis engine
  useEffect(() => {
    setAudioSettings(audio);
  }, [audio]);

  // Unlock Web Audio on first pointer or keyboard gesture
  useEffect(() => {
    const handleFirstGesture = () => {
      unlockAudio();
    };
    window.addEventListener("pointerdown", handleFirstGesture, {
      once: true,
      passive: true,
    });
    window.addEventListener("keydown", handleFirstGesture, {
      once: true,
      passive: true,
    });
    return () => {
      window.removeEventListener("pointerdown", handleFirstGesture);
      window.removeEventListener("keydown", handleFirstGesture);
    };
  }, []);

  // Keep selectedDay synced live with state.days by day number
  const selectedDay = useMemo(
    () =>
      selectedDayNumber !== null
        ? (state.days.find((day) => day.day === selectedDayNumber) ?? null)
        : null,
    [selectedDayNumber, state.days]
  );

  const day29 = useMemo(
    () => state.days.find((day) => day.day === 29) ?? null,
    [state.days]
  );

  // Guard against stale Shaurya-only UI or locked-day modals after role/preview changes
  useEffect(() => {
    if (state.role !== "shaurya") {
      setIsDeskOpen(false);
    }
    if (
      selectedDay &&
      !selectedDay.isDateUnlocked &&
      !(state.role === "shaurya" && state.previewMode)
    ) {
      setSelectedDayNumber(null);
    }
    if (
      isFinaleOpen &&
      !state.tributeAvailable &&
      !(state.role === "shaurya" && state.previewMode)
    ) {
      setIsFinaleOpen(false);
      setIsCinemaPlaying(false);
    }
  }, [
    state.role,
    state.previewMode,
    state.tributeAvailable,
    selectedDay,
    isFinaleOpen,
  ]);

  const handleToggleMute = useCallback(() => {
    unlockAudio();
    toggleMute();
  }, [toggleMute]);

  const handleAuthenticate = useCallback(
    async (role: VisitorRole, pin: string) => {
      unlockAudio();
      const result = await authenticate(role, pin);
      if (result.ok) {
        setIsVisitorModalOpen(false);
        if (role !== "shaurya") {
          setIsDeskOpen(false);
        }
      }
      return result;
    },
    [authenticate]
  );

  const handleOpenVisitorSwitcher = useCallback(() => {
    unlockAudio();
    setIsVisitorModalOpen(true);
  }, []);

  const handleOpenDesk = useCallback(() => {
    unlockAudio();
    if (state.role === "shaurya") {
      setIsDeskOpen(true);
    }
  }, [state.role]);

  const handleSelectDay = useCallback(
    (day: CalendarDayView, _element: HTMLElement) => {
      unlockAudio();
      const isAccessible =
        day.isDateUnlocked || (state.role === "shaurya" && state.previewMode);

      if (!isAccessible) {
        showToast(
          `December ${day.day} is sealed until ${day.dateLabel} (${state.timezone}).`
        );
        return;
      }

      if (!state.role) {
        setIsVisitorModalOpen(true);
        return;
      }

      setSelectedDayNumber(day.day);
    },
    [state.role, state.previewMode, state.timezone, showToast]
  );

  const handleOpenFinale = useCallback(() => {
    unlockAudio();
    const canOpenFinale =
      state.tributeAvailable || (state.role === "shaurya" && state.previewMode);

    if (!canOpenFinale) {
      showToast("The December 29 Birthday Reel unlocks on December 29.");
      return;
    }

    if (!state.role) {
      setIsVisitorModalOpen(true);
      return;
    }

    setSelectedDayNumber(null);
    setIsFinaleOpen(true);
  }, [state.tributeAvailable, state.role, state.previewMode, showToast]);

  const handleCloseFinale = useCallback(() => {
    setIsFinaleOpen(false);
    setIsCinemaPlaying(false);
  }, []);

  const handleOpenDeskFromFinale = useCallback(() => {
    setIsFinaleOpen(false);
    setIsCinemaPlaying(false);
    if (state.role === "shaurya") {
      setIsDeskOpen(true);
    }
  }, [state.role]);

  const handleCrossDay = useCallback(
    async (dayNumber: number) => {
      setIsCrossing(true);
      try {
        await crossDay(dayNumber);
      } finally {
        setIsCrossing(false);
      }
    },
    [crossDay]
  );

  const canLaunchFinale =
    state.tributeAvailable || (state.role === "shaurya" && state.previewMode);

  return (
    <div className="cotton-grain-overlay min-h-screen bg-canvas-cotton text-espresso-plum flex flex-col">
      <SakuraBackdrop enabled={audio.ambientEnabled} paused={isCinemaPlaying} />
      <AmbientCanvas enabled={audio.ambientEnabled} paused={isCinemaPlaying} />
      <AmbientMusic muted={audio.muted} paused={isCinemaPlaying} />

      <CalendarHeader
        state={state}
        audio={audio}
        onToggleMute={handleToggleMute}
        onSwitchVisitor={handleOpenVisitorSwitcher}
        onTogglePreviewMode={togglePreviewMode}
        onOpenDesk={handleOpenDesk}
      />

      <main className="relative z-10 flex-1">
        {isLoading && (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mb-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-hairline-rule bg-raised-card/90 px-3 py-1 font-sans text-[11px] text-muted-meta shadow-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-wax-seal animate-pulse" />
              <span>Syncing keepsake ledger…</span>
            </div>
          </div>
        )}

        <CalendarGrid
          state={state}
          onSelectDay={handleSelectDay}
          onOpenFinale={handleOpenFinale}
        />
      </main>

      {(toastMessage || error) && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-md w-[calc(100%-2rem)] rounded-sm border border-wax-seal/35 bg-raised-card/95 px-4 py-2.5 text-center font-sans text-xs text-espresso-plum shadow-[var(--shadow-keepsake-modal)]"
        >
          {toastMessage ?? error}
        </div>
      )}

      <GatekeeperModal
        isOpen={!state.role || isVisitorModalOpen}
        onAuthenticate={handleAuthenticate}
        onClose={() => setIsVisitorModalOpen(false)}
        onLogout={() => {
          logout();
          setIsVisitorModalOpen(false);
        }}
        canDismiss={Boolean(state.role)}
      />

      <LetterModal
        day={selectedDay}
        currentRole={state.role}
        onClose={() => setSelectedDayNumber(null)}
        onCrossDay={handleCrossDay}
        onOpenFinale={
          selectedDay?.isDec29 && canLaunchFinale ? handleOpenFinale : undefined
        }
        isCrossing={isCrossing}
      />

      <FinaleCinemaModal
        isOpen={isFinaleOpen}
        tribute={tribute}
        day29={day29}
        onClose={handleCloseFinale}
        onOpenDesk={
          state.role === "shaurya" ? handleOpenDeskFromFinale : undefined
        }
        isShaurya={state.role === "shaurya"}
        onCinemaPlayStateChange={setIsCinemaPlaying}
      />

      {state.role === "shaurya" && (
        <SnowmanDeskDrawer
          isOpen={isDeskOpen}
          state={state}
          tribute={tribute}
          onClose={() => setIsDeskOpen(false)}
          onTogglePreviewMode={togglePreviewMode}
          onUpdateDay={updateDayMessage}
          onUncrossDay={uncrossDay}
          onUpdateTribute={updateTribute}
          isConvexConnected={isConvexConnected}
        />
      )}
    </div>
  );
}
