import { useEffect, useRef, useState } from "react";
import { EASES, DrawSVGPlugin, gsap, MorphSVGPlugin, prefersReducedMotion, SplitText, useGSAP } from "../lib/gsap";
import {
  playInkScratch,
  playRevealChime,
  playWaxSealPop,
  unlockAudio,
} from "../lib/sound";
import type { CalendarDayView, VisitorRole } from "../types/calendar";

export interface LetterModalProps {
  day: CalendarDayView | null;
  currentRole: VisitorRole | null;
  onClose: () => void;
  onCrossDay: (dayNumber: number) => Promise<void>;
  onOpenFinale?: () => void;
  isCrossing?: boolean;
}

function formatCrossedDate(timestamp: number | null): string | null {
  if (!timestamp) return null;
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
    }).format(new Date(timestamp));
  } catch {
    return "Marked";
  }
}

export function LetterModal({
  day,
  currentRole,
  onClose,
  onCrossDay,
  onOpenFinale,
  isCrossing = false,
}: LetterModalProps) {
  const modalRootRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const sealPathRef = useRef<SVGPathElement | null>(null);
  const sealTargetPeelRef = useRef<SVGPathElement | null>(null);
  const sealGroupRef = useRef<SVGGElement | null>(null);
  const headerStrokeRef = useRef<SVGPathElement | null>(null);
  const messageBodyRef = useRef<HTMLParagraphElement | null>(null);
  const flourishRef = useRef<SVGPathElement | null>(null);
  const signOffRef = useRef<HTMLParagraphElement | null>(null);
  const polaroidRef = useRef<HTMLDivElement | null>(null);

  const [sealBreaking, setSealBreaking] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const chimePlayedForDayRef = useRef<number | null>(null);

  const hasCurrentRoleCrossed =
    day !== null &&
    ((currentRole === "shaurya" && day.shauryaCrossedAt !== null) ||
      (currentRole === "shahee" && day.shaheeCrossedAt !== null));

  const isLetterVisible =
    day !== null &&
    Boolean(day.message) &&
    (hasCurrentRoleCrossed || day.isRevealed);

  // Reset transient state when switching days or closing
  useEffect(() => {
    setSealBreaking(false);
    setLocalError(null);
    if (!day) {
      chimePlayedForDayRef.current = null;
    }
  }, [day?.day]);

  // Escape key dismissal
  useEffect(() => {
    if (!day) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [day, onClose]);

  // Card entrance choreography
  useGSAP(
    () => {
      if (!day || !cardRef.current || !backdropRef.current) return;

      const mm = gsap.matchMedia();
      mm.add(
        {
          reduced: "(prefers-reduced-motion: reduce)",
          motion: "(prefers-reduced-motion: no-preference)",
        },
        (context) => {
          const reduced = context.conditions?.reduced;

          if (reduced) {
            gsap.fromTo(
              backdropRef.current,
              { opacity: 0 },
              { opacity: 1, duration: 0.16 }
            );
            gsap.fromTo(
              cardRef.current,
              { opacity: 0 },
              { opacity: 1, duration: 0.18 }
            );
            return;
          }

          gsap.fromTo(
            backdropRef.current,
            { opacity: 0 },
            { opacity: 1, duration: 0.32, ease: "power2.out" }
          );
          gsap.fromTo(
            cardRef.current,
            { opacity: 0, y: 24, scale: 0.96 },
            {
              opacity: 1,
              y: 0,
              scale: 1,
              duration: 0.44,
              ease: EASES.ribbonSettle,
            }
          );
        }
      );
    },
    { scope: modalRootRef, dependencies: [day?.day] }
  );

  // Letter text SplitText + DrawSVG divider flourish + sign-off + chime choreography
  useGSAP(
    () => {
      if (!day || !isLetterVisible) return;

      let splitInstance: SplitText | null = null;
      const reduced = prefersReducedMotion();

      if (chimePlayedForDayRef.current !== day.day) {
        chimePlayedForDayRef.current = day.day;
        const chimeTimer = window.setTimeout(
          () => playRevealChime(),
          reduced ? 60 : 420
        );
        // Clear timer if unmounted early
        if (reduced) {
          return () => window.clearTimeout(chimeTimer);
        }
      }

      if (reduced) {
        if (messageBodyRef.current) {
          gsap.set(messageBodyRef.current, { opacity: 1 });
        }
        if (signOffRef.current) {
          gsap.set(signOffRef.current, { opacity: 1 });
        }
        return;
      }

      const tl = gsap.timeline({ delay: 0.08 });

      if (polaroidRef.current) {
        tl.fromTo(
          polaroidRef.current,
          { opacity: 0, y: 14, rotation: -3 },
          {
            opacity: 1,
            y: 0,
            rotation: -1.5,
            duration: 0.48,
            ease: EASES.ribbonSettle,
          },
          0
        );
      }

      if (messageBodyRef.current) {
        try {
          let splitAnimated = false;
          splitInstance = SplitText.create(messageBodyRef.current, {
            type: "lines",
            mask: "lines",
            autoSplit: true,
            onSplit: (self) => {
              if (splitAnimated || self.lines.length === 0) return;
              splitAnimated = true;
              gsap.fromTo(
                self.lines,
                { yPercent: 108, opacity: 0 },
                {
                  yPercent: 0,
                  opacity: 1,
                  duration: 0.54,
                  stagger: 0.065,
                  ease: EASES.ribbonSettle,
                  delay: 0.1,
                }
              );
            },
          });
        } catch {
          tl.fromTo(
            messageBodyRef.current,
            { opacity: 0, y: 12 },
            { opacity: 1, y: 0, duration: 0.45, ease: EASES.ribbonSettle },
            0.1
          );
        }
      }

      if (flourishRef.current) {
        tl.fromTo(
          flourishRef.current,
          { drawSVG: "0%", opacity: 1 },
          {
            drawSVG: "100%",
            duration: 0.55,
            ease: EASES.inkFlow,
            clearProps: "strokeDashoffset,strokeDasharray",
          },
          0.38
        );
      }

      if (signOffRef.current) {
        tl.fromTo(
          signOffRef.current,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.48, ease: EASES.ribbonSettle },
          0.56
        );
      }

      return () => {
        if (splitInstance) {
          splitInstance.revert();
        }
      };
    },
    { scope: modalRootRef, dependencies: [day?.day, isLetterVisible] }
  );

  const handleBreakSealAndCross = async () => {
    if (!day || isCrossing || sealBreaking) return;
    unlockAudio();
    setLocalError(null);
    setSealBreaking(true);

    playInkScratch();

    const reduced = prefersReducedMotion();

    if (!reduced) {
      const tl = gsap.timeline();

      if (headerStrokeRef.current) {
        tl.fromTo(
          headerStrokeRef.current,
          { drawSVG: "0%", opacity: 1 },
          { drawSVG: "100%", duration: 0.36, ease: EASES.inkFlow },
          0
        );
      }

      if (sealPathRef.current && sealTargetPeelRef.current) {
        try {
          if (typeof MorphSVGPlugin !== "undefined") {
            tl.to(
              sealPathRef.current,
              {
                morphSVG: sealTargetPeelRef.current,
                duration: 0.36,
                ease: EASES.paperDetent,
                onStart: () => playWaxSealPop(),
              },
              0.14
            );
          }
        } catch {
          // Fallback if MorphSVG isn't active
        }
      }

      if (sealGroupRef.current) {
        tl.to(
          sealGroupRef.current,
          {
            scale: 1.12,
            opacity: 0,
            y: -6,
            duration: 0.34,
            ease: "power2.out",
          },
          0.28
        );
      }

      await new Promise<void>((resolve) => {
        tl.eventCallback("onComplete", () => resolve());
        window.setTimeout(resolve, 520);
      });
    } else {
      playWaxSealPop();
    }

    try {
      await onCrossDay(day.day);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Could not mark this day right now."
      );
    } finally {
      setSealBreaking(false);
    }
  };

  if (!day) return null;

  const shauryaDate = formatCrossedDate(day.shauryaCrossedAt);
  const shaheeDate = formatCrossedDate(day.shaheeCrossedAt);
  const busy = isCrossing || sealBreaking;
  const activeStrokeColor =
    currentRole === "shaurya" ? "#5B6B7C" : "#B96B73";

  // Keep reference to DrawSVGPlugin so tree-shaking retains registration
  void DrawSVGPlugin;

  return (
    <div
      ref={modalRootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`letter-modal-title-${day.day}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
    >
      {/* Single backdrop-filter warm espresso-plum scrim */}
      <div
        ref={backdropRef}
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 bg-espresso-plum/45 backdrop-blur-sm"
      />

      {/* Centered Cotton-Paper Letter Card */}
      <div
        ref={cardRef}
        className="relative z-10 w-full max-w-lg my-auto rounded-[4px] bg-raised-card paper-grain stationery-inner-rule border border-hairline-rule p-6 sm:p-9 text-espresso-plum"
        style={{
          boxShadow: "var(--shadow-keepsake-modal)",
        }}
      >
        {/* Subtle SVG deckled corner accents */}
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="pointer-events-none absolute top-2.5 left-2.5 w-4 h-4 text-shahee-rose/35"
          fill="none"
        >
          <path d="M2 12V2H12" stroke="currentColor" strokeWidth="1" />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="pointer-events-none absolute bottom-2.5 right-2.5 w-4 h-4 text-shahee-rose/35"
          fill="none"
        >
          <path d="M22 12V22H12" stroke="currentColor" strokeWidth="1" />
        </svg>

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close letter"
          className="absolute top-4 right-4 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full border border-hairline-rule/80 bg-canvas-cotton/80 text-muted-meta hover:text-espresso-plum hover:border-shahee-rose/50 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-wax-seal"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M4 4L12 12M12 4L4 12"
              stroke="currentColor"
              strokeWidth="1.35"
              strokeLinecap="round"
            />
          </svg>
        </button>

        {/* Date Header + Mini Cross Stroke Visual */}
        <div className="flex items-center justify-between gap-4 pr-8">
          <div className="flex items-center gap-3">
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] border border-hairline-rule bg-canvas-cotton">
              <span className="font-serif text-xl font-medium text-espresso-plum">
                {day.day}
              </span>
              <svg
                viewBox="0 0 40 40"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full p-1.5 ink-multiply"
              >
                {day.shauryaCrossedAt !== null && (
                  <path
                    d="M6 8 C 16 18, 25 25, 34 33"
                    fill="none"
                    stroke="#5B6B7C"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                )}
                {day.shaheeCrossedAt !== null && (
                  <path
                    d="M34 7 C 24 17, 15 26, 6 33"
                    fill="none"
                    stroke="#B96B73"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                )}
                {/* Active drawing stroke during seal break */}
                <path
                  ref={headerStrokeRef}
                  d={
                    currentRole === "shaurya"
                      ? "M6 8 C 16 18, 25 25, 34 33"
                      : "M34 7 C 24 17, 15 26, 6 33"
                  }
                  fill="none"
                  stroke={activeStrokeColor}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0"
                />
              </svg>
            </div>

            <div>
              <p className="font-sans text-[10.5px] uppercase tracking-[0.18em] text-muted-meta">
                {day.dateLabel} · {day.weekdayLabel}
              </p>
              <h2
                id={`letter-modal-title-${day.day}`}
                className="font-serif text-2xl sm:text-[1.7rem] font-medium italic leading-tight text-espresso-plum mt-0.5"
              >
                {isLetterVisible && day.title
                  ? day.title
                  : day.isDec29
                    ? "December 29 Keepsake"
                    : `A Note for December ${day.day}`}
              </h2>
            </div>
          </div>
        </div>

        <div className="hairline-divider my-5" />

        {/* Body: Sealed State, Marked-Waiting State, OR Revealed Letter */}
        {!isLetterVisible && hasCurrentRoleCrossed ? (
          <div className="py-6 text-center">
            <p className="font-serif italic text-xl text-espresso-plum">
              Your mark is sealed for December {day.day}.
            </p>
            <p className="mt-2 max-w-xs mx-auto font-sans text-xs leading-relaxed text-muted-meta">
              {currentRole === "shaurya"
                ? "Shahee hasn't crossed off this day yet — the letter will reveal once she breaks the seal."
                : "This note will reveal as soon as today's letter unlocks."}
            </p>
          </div>
        ) : !isLetterVisible ? (
          <div className="py-4 text-center">
            <div className="mx-auto mb-5 flex flex-col items-center">
              <button
                type="button"
                onClick={handleBreakSealAndCross}
                disabled={busy || !currentRole}
                aria-label="Break wax seal and cross off this day"
                className="group relative inline-flex items-center justify-center rounded-full p-2 focus-visible:outline-2 focus-visible:outline-wax-seal cursor-pointer disabled:cursor-not-allowed"
              >
                <svg
                  width="92"
                  height="92"
                  viewBox="0 0 96 96"
                  fill="none"
                  className="transition-transform duration-300 group-hover:scale-105 group-active:scale-95"
                  style={{
                    filter: "drop-shadow(0 8px 16px rgba(125, 50, 62, 0.28))",
                  }}
                >
                  <defs>
                    {/* Hidden peeled/broken target shape for MorphSVGPlugin */}
                    <path
                      ref={sealTargetPeelRef}
                      d="M48 14C56 26 68 18 76 30C84 42 74 56 80 68C68 74 54 62 44 74C32 82 22 68 16 56C12 42 26 30 34 20C40 12 44 10 48 14Z"
                    />
                  </defs>
                  <g ref={sealGroupRef}>
                    <path
                      ref={sealPathRef}
                      d="M48 6C56.8 6 62.4 10.8 68.8 13.2C75.6 15.8 82.4 20.4 85.2 27.4C88.2 34.6 90 40.8 89.2 48.8C88.4 56.8 84.6 64.2 79.6 70.2C74.4 76.4 67.8 82.4 59.6 85.4C51.6 88.2 43.6 88.6 35.6 85.8C27.4 83 19.8 77.8 15.2 70.8C10.4 63.6 7.2 55.8 7.2 47.2C7.2 38.6 11 30.4 16.2 23.8C21.6 17 28.6 11.6 36.4 8.6C40.6 7 44.2 6 48 6Z"
                      fill="#7D323E"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r="29"
                      stroke="rgba(249,244,241,0.34)"
                      strokeWidth="1.2"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r="23"
                      stroke="rgba(249,244,241,0.18)"
                      strokeWidth="0.9"
                    />
                    {/* Delicate heart & winter star inside wax seal */}
                    <path
                      d="M48 60.5C48 60.5 35 52.2 35 43.2C35 39 38.3 36 42.1 36C44.7 36 46.8 37.4 48 39.4C49.2 37.4 51.3 36 53.9 36C57.7 36 61 39 61 43.2C61 52.2 48 60.5 48 60.5Z"
                      stroke="#F9F4F1"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                </svg>
              </button>

              <p className="mt-3 max-w-xs font-serif italic text-lg text-espresso-plum/85">
                {day.shauryaCrossedAt !== null && currentRole === "shahee"
                  ? "Snowman already marked today — break the seal to add yours and read his note."
                  : "Cross off today to break the seal and read your note."}
              </p>
            </div>

            {localError && (
              <p className="mb-4 font-sans text-xs text-wax-seal">
                {localError}
              </p>
            )}

            <button
              type="button"
              onClick={handleBreakSealAndCross}
              disabled={busy || !currentRole}
              className="inline-flex items-center justify-center gap-2 rounded-[3px] bg-wax-seal px-6 py-3 font-sans text-xs font-medium uppercase tracking-[0.16em] text-raised-card transition-all hover:bg-wax-seal/90 active:scale-[0.98] disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wax-seal"
              style={{
                boxShadow: "var(--shadow-wax-seal)",
              }}
            >
              {busy ? "Breaking Seal..." : "Cross Off & Break Seal"}
            </button>
          </div>
        ) : (
          <div>
            {/* Optional Tucked-In Polaroid / Deckled Print */}
            {day.photoUrl && (
              <div
                ref={polaroidRef}
                className="mx-auto mb-6 max-w-[260px] rounded-[2px] border border-hairline-rule bg-raised-card p-2.5 pb-5 shadow-[0_10px_24px_-10px_rgba(43,33,37,0.22)] -rotate-1"
              >
                <div className="overflow-hidden rounded-[1px] bg-debossed-well aspect-[4/3]">
                  <img
                    src={day.photoUrl}
                    alt={day.title ?? `December ${day.day} memory`}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
                <p className="mt-2.5 text-center font-script text-base text-muted-meta">
                  {day.dateLabel}
                </p>
              </div>
            )}

            {/* Daily Message Body */}
            <div className="px-1 sm:px-2">
              <p
                ref={messageBodyRef}
                className="font-serif text-[1.18rem] sm:text-[1.26rem] leading-[1.72] text-espresso-plum whitespace-pre-line"
              >
                {day.message}
              </p>
            </div>

            {/* DrawSVG Divider Flourish */}
            <div className="my-5 flex justify-center">
              <svg
                width="140"
                height="18"
                viewBox="0 0 140 18"
                fill="none"
                aria-hidden="true"
                className="text-shahee-rose/65"
              >
                <path
                  ref={flourishRef}
                  d="M6 9 C 28 9, 44 9, 58 9 C 64 9, 66 3, 70 9 C 74 15, 76 9, 82 9 C 96 9, 112 9, 134 9"
                  stroke="currentColor"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            {/* Handwritten Sign-Off */}
            <p
              ref={signOffRef}
              className="text-center font-script text-[1.65rem] sm:text-[1.85rem] leading-snug text-wax-seal"
            >
              {day.signOff ?? "Your Snowman Lovess youu!!"}
            </p>

            {/* Prompt to add own cross if viewing via preview or partial state */}
            {currentRole && !hasCurrentRoleCrossed && (
              <div className="mt-5 flex flex-col items-center">
                {localError && (
                  <p className="mb-2 font-sans text-xs text-wax-seal">
                    {localError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleBreakSealAndCross}
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-[3px] border border-wax-seal/40 bg-soft-blush/70 px-4 py-2 font-sans text-[11px] font-medium uppercase tracking-[0.14em] text-wax-seal hover:bg-soft-blush transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy ? "Marking..." : "Add Your Cross"}
                </button>
              </div>
            )}

            {/* Launch Dec 29 Birthday Reel Cinema Modal from the Day 29 letter */}
            {day.isDec29 && onOpenFinale && (
              <div className="mt-6 flex justify-center">
                <button
                  type="button"
                  onClick={onOpenFinale}
                  className="inline-flex items-center gap-2 rounded-[3px] bg-wax-seal px-5 py-2.5 font-sans text-xs font-medium uppercase tracking-[0.16em] text-canvas-cotton shadow-[var(--shadow-wax-seal)] hover:bg-[#6A2833] active:scale-[0.985] transition-all cursor-pointer"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 18 18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.35"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="2.5" y="3.8" width="13" height="10.4" rx="1.5" />
                    <path d="M7.5 6.8 11.5 9l-4 2.2V6.8Z" />
                  </svg>
                  <span>Open Birthday Cinema Reel</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Dual-Signature Keepsake Footer */}
        <div className="hairline-divider mt-6 mb-4" />
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-sans text-muted-meta">
          <div className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={[
                "inline-block h-2 w-2 rounded-full",
                shauryaDate ? "bg-snowman-slate" : "border border-snowman-slate/45",
              ].join(" ")}
            />
            <span className={shauryaDate ? "text-snowman-slate font-medium" : ""}>
              {shauryaDate
                ? `Signed by Snowman · ${shauryaDate}`
                : "Waiting for Snowman's mark"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={[
                "inline-block h-2 w-2 rounded-full",
                shaheeDate ? "bg-shahee-rose" : "border border-shahee-rose/45",
              ].join(" ")}
            />
            <span className={shaheeDate ? "text-shahee-rose font-medium" : ""}>
              {shaheeDate
                ? `Signed by Shahee · ${shaheeDate}`
                : "Waiting for Shahee's mark"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
