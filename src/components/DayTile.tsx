import { useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { EASES, gsap, prefersReducedMotion, useGSAP } from "../lib/gsap";
import { unlockAudio } from "../lib/sound";
import type { CalendarDayView, VisitorRole } from "../types/calendar";

export interface DayTileProps {
  day: CalendarDayView;
  currentRole: VisitorRole | null;
  previewMode: boolean;
  isFeaturedDec29?: boolean;
  onSelectDay: (day: CalendarDayView, element: HTMLElement) => void;
}

export function DayTile({
  day,
  currentRole,
  previewMode,
  isFeaturedDec29 = false,
  onSelectDay,
}: DayTileProps) {
  const tileRef = useRef<HTMLButtonElement | null>(null);
  const shauryaStrokeRef = useRef<SVGPathElement | null>(null);
  const shaheeStrokeRef = useRef<SVGPathElement | null>(null);
  const shauryaStampRef = useRef<SVGSVGElement | null>(null);
  const shaheeStampRef = useRef<SVGSVGElement | null>(null);
  const dec29SealRef = useRef<SVGSVGElement | null>(null);

  const prevShauryaRef = useRef<number | null>(day.shauryaCrossedAt);
  const prevShaheeRef = useRef<number | null>(day.shaheeCrossedAt);
  const fineHoverAllowedRef = useRef<boolean>(false);

  const isPreviewUnlocked = currentRole === "shaurya" && previewMode;
  const isAccessible = day.isDateUnlocked || isPreviewUnlocked;
  const isLocked = !isAccessible;

  const hasShaurya = day.shauryaCrossedAt !== null;
  const hasShahee = day.shaheeCrossedAt !== null;
  const hasBoth = day.crossStatus === "both";

  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(
        {
          reduced: "(prefers-reduced-motion: reduce)",
          finePointer: "(hover: hover) and (pointer: fine)",
        },
        (context) => {
          const { reduced, finePointer } = context.conditions ?? {};
          fineHoverAllowedRef.current = Boolean(finePointer && !reduced);

          if (isFeaturedDec29 && dec29SealRef.current && !reduced && isAccessible) {
            gsap.to(dec29SealRef.current, {
              scale: 1.03,
              duration: 2.2,
              repeat: -1,
              yoyo: true,
              ease: "sine.inOut",
            });
          }
        }
      );
    },
    { scope: tileRef, dependencies: [isFeaturedDec29, isAccessible] }
  );

  // Animate newly added strokes when timestamp transitions from null -> timestamp
  useGSAP(
    () => {
      const reduced = prefersReducedMotion();

      if (prevShauryaRef.current === null && day.shauryaCrossedAt !== null) {
        if (shauryaStrokeRef.current) {
          if (reduced) {
            gsap.set(shauryaStrokeRef.current, { opacity: 1 });
          } else {
            gsap.fromTo(
              shauryaStrokeRef.current,
              { drawSVG: "0%", opacity: 1 },
              {
                drawSVG: "100%",
                duration: 0.42,
                ease: EASES.inkFlow,
                clearProps: "strokeDashoffset,strokeDasharray",
              }
            );
          }
        }
        if (shauryaStampRef.current && !reduced) {
          gsap.fromTo(
            shauryaStampRef.current,
            { scale: 0.55, opacity: 0 },
            { scale: 1, opacity: 1, duration: 0.28, delay: 0.18, ease: EASES.paperDetent }
          );
        }
      }
      prevShauryaRef.current = day.shauryaCrossedAt;

      if (prevShaheeRef.current === null && day.shaheeCrossedAt !== null) {
        if (shaheeStrokeRef.current) {
          if (reduced) {
            gsap.set(shaheeStrokeRef.current, { opacity: 1 });
          } else {
            gsap.fromTo(
              shaheeStrokeRef.current,
              { drawSVG: "0%", opacity: 1 },
              {
                drawSVG: "100%",
                duration: 0.42,
                ease: EASES.inkFlow,
                clearProps: "strokeDashoffset,strokeDasharray",
              }
            );
          }
        }
        if (shaheeStampRef.current && !reduced) {
          gsap.fromTo(
            shaheeStampRef.current,
            { scale: 0.55, opacity: 0 },
            { scale: 1, opacity: 1, duration: 0.28, delay: 0.18, ease: EASES.paperDetent }
          );
        }
      }
      prevShaheeRef.current = day.shaheeCrossedAt;
    },
    { scope: tileRef, dependencies: [day.shauryaCrossedAt, day.shaheeCrossedAt] }
  );

  const handlePointerDown = contextSafe(() => {
    unlockAudio();
    if (isLocked || !tileRef.current || prefersReducedMotion()) return;
    gsap.to(tileRef.current, {
      scale: 0.965,
      duration: 0.08,
      ease: "power2.out",
      overwrite: "auto",
    });
  });

  const handlePointerUpOrCancel = contextSafe(() => {
    if (!tileRef.current || prefersReducedMotion()) return;
    gsap.to(tileRef.current, {
      scale: 1,
      duration: 0.28,
      ease: EASES.paperDetent,
      overwrite: "auto",
    });
  });

  const handlePointerMove = contextSafe(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (isLocked || !fineHoverAllowedRef.current || !tileRef.current) return;
      const rect = tileRef.current.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const relX = (event.clientX - rect.left) / rect.width - 0.5;
      const relY = (event.clientY - rect.top) / rect.height - 0.5;
      const tiltAngle = Math.max(-1.8, Math.min(1.8, relX * 3.2 - relY * 1.1));

      gsap.to(tileRef.current, {
        rotation: tiltAngle,
        y: -1.5,
        duration: 0.24,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
  );

  const handlePointerLeave = contextSafe(() => {
    if (!tileRef.current || prefersReducedMotion()) return;
    gsap.to(tileRef.current, {
      rotation: 0,
      y: 0,
      scale: 1,
      duration: 0.34,
      ease: EASES.ribbonSettle,
      overwrite: "auto",
    });
  });

  const handleClick = () => {
    unlockAudio();
    if (isLocked || !tileRef.current) return;
    onSelectDay(day, tileRef.current);
  };

  // Determine card surface styling
  const surfaceClass = isLocked
    ? "letterpress-debossed cursor-not-allowed"
    : hasBoth
      ? "letterpress-card bg-soft-blush/70 hover:border-shahee-rose/60 cursor-pointer"
      : "letterpress-card hover:border-dusty-blush cursor-pointer";

  const featuredRingClass = isFeaturedDec29
    ? "stationery-inner-rule h-full flex-1 flex flex-col min-h-[118px] md:min-h-[132px]"
    : "h-full min-h-[96px] md:min-h-[112px]";

  const todayHighlightClass =
    day.isToday && !isLocked
      ? "ring-1 ring-wax-seal/35 border-wax-seal/45"
      : "";

  const ariaStatus = isLocked
    ? `December ${day.day}, locked until December ${day.day}`
    : hasBoth
      ? `December ${day.day}, crossed by both Snowman and Shahee`
      : hasShaurya
        ? `December ${day.day}, crossed by Snowman`
        : hasShahee
          ? `December ${day.day}, crossed by Shahee`
          : `December ${day.day}, ready to cross off`;

  return (
    <button
      ref={tileRef}
      type="button"
      data-flip-id={`day-card-${day.day}`}
      disabled={isLocked}
      aria-label={ariaStatus}
      onClick={handleClick}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={[
        "group relative w-full rounded-[3px] p-2.5 md:p-3 text-left transition-colors duration-200 select-none overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wax-seal",
        surfaceClass,
        featuredRingClass,
        todayHighlightClass,
      ].join(" ")}
    >
      {/* Today's delicate silk-ribbon corner bookmark */}
      {day.isToday && !isLocked && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-2.5 z-20 flex flex-col items-center"
        >
          <svg
            width="14"
            height="22"
            viewBox="0 0 14 22"
            fill="none"
            className="drop-shadow-[0_1px_2px_rgba(125,50,62,0.28)]"
          >
            <path
              d="M1 0H13V20.5L7 15.8L1 20.5V0Z"
              fill="#7D323E"
            />
            <path
              d="M3.2 0V16.5"
              stroke="rgba(253,251,249,0.28)"
              strokeWidth="0.75"
            />
          </svg>
        </span>
      )}

      {/* Top corner stamps (Snowman top-left, Shahee top-right) */}
      {!isLocked && (
        <div className="relative z-10 flex items-start justify-between h-4">
          {/* Shaurya / Snowman stamp */}
          <div className="flex items-center gap-1">
            {hasShaurya ? (
              <svg
                ref={shauryaStampRef}
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                aria-label="Crossed by Snowman"
                className="text-snowman-slate shrink-0"
              >
                <circle
                  cx="8"
                  cy="5"
                  r="2.2"
                  stroke="currentColor"
                  strokeWidth="1.25"
                />
                <circle
                  cx="8"
                  cy="10.7"
                  r="3.2"
                  stroke="currentColor"
                  strokeWidth="1.25"
                />
                <path
                  d="M6.2 3.1H9.8"
                  stroke="currentColor"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              <span className="font-sans text-[9px] uppercase tracking-[0.14em] text-muted-meta/80">
                {day.weekdayLabel}
              </span>
            )}
          </div>

          {/* Shahee heart/rosebud stamp (nudged left if Today ribbon is present) */}
          <div
            className={`flex items-center gap-1 ${day.isToday ? "mr-4" : ""}`}
          >
            {hasShahee && (
              <svg
                ref={shaheeStampRef}
                width="13"
                height="13"
                viewBox="0 0 16 16"
                fill="none"
                aria-label="Crossed by Shahee"
                className="text-shahee-rose shrink-0"
              >
                <path
                  d="M8 13.4C8 13.4 2.5 9.8 2.5 5.8C2.5 4.0 3.9 2.7 5.5 2.7C6.6 2.7 7.5 3.3 8 4.2C8.5 3.3 9.4 2.7 10.5 2.7C12.1 2.7 13.5 4.0 13.5 5.8C13.5 9.8 8 13.4 8 13.4Z"
                  stroke="currentColor"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </div>
        </div>
      )}

      {/* Locked top motif */}
      {isLocked && (
        <div className="relative z-10 flex items-center justify-between h-4">
          <span className="font-sans text-[9px] uppercase tracking-[0.14em] text-muted-meta/60">
            {day.weekdayLabel}
          </span>
          <svg
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            className="text-muted-meta/55 shrink-0"
          >
            <rect
              x="3.5"
              y="7.2"
              width="9"
              height="6.3"
              rx="1.2"
              stroke="currentColor"
              strokeWidth="1.25"
            />
            <path
              d="M5.5 7.2V5.3C5.5 3.9 6.6 2.8 8 2.8C9.4 2.8 10.5 3.9 10.5 5.3V7.2"
              stroke="currentColor"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
            <circle cx="8" cy="10.3" r="0.8" fill="currentColor" />
          </svg>
        </div>
      )}

      {/* Center Numeral & Featured Dec 29 Layout */}
      {isFeaturedDec29 ? (
        <div className="relative z-10 mt-1.5 my-auto flex items-center justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2">
              <span
                className={[
                  "font-serif text-4xl md:text-[2.65rem] leading-none font-medium tracking-tight",
                  isLocked ? "text-muted-meta/55" : "text-espresso-plum",
                ].join(" ")}
              >
                {day.day}
              </span>
              <span className="font-serif italic text-sm md:text-base text-wax-seal">
                Dec 29 · Her Day
              </span>
            </div>
            <p className="mt-1.5 font-sans text-[10px] uppercase tracking-[0.15em] text-muted-meta">
              {isLocked
                ? "Unlocks Dec 29 · Birthday Reel"
                : "Birthday Reel & Final Letter"}
            </p>
          </div>

          {/* Pressed Burgundy Wax Seal Crest */}
          <svg
            ref={dec29SealRef}
            width="44"
            height="44"
            viewBox="0 0 48 48"
            fill="none"
            aria-hidden="true"
            className={isLocked ? "opacity-45 shrink-0" : "shrink-0"}
            style={{
              filter: "drop-shadow(0 3px 6px rgba(125, 50, 62, 0.25))",
            }}
          >
            <path
              d="M24 3C28.4 3 31.2 5.4 34.4 6.6C37.8 7.9 41.2 10.2 42.6 13.7C44.1 17.3 45 20.4 44.6 24.4C44.2 28.4 42.3 32.1 39.8 35.1C37.2 38.2 33.9 41.2 29.8 42.7C25.8 44.1 21.8 44.3 17.8 42.9C13.7 41.5 9.9 38.9 7.6 35.4C5.2 31.8 3.6 27.9 3.6 23.6C3.6 19.3 5.5 15.2 8.1 11.9C10.8 8.5 14.3 5.8 18.2 4.3C20.3 3.5 22.1 3 24 3Z"
              fill="#7D323E"
            />
            <circle
              cx="24"
              cy="24"
              r="14.5"
              stroke="rgba(249,244,241,0.34)"
              strokeWidth="1"
            />
            <circle
              cx="24"
              cy="24"
              r="11.5"
              stroke="rgba(249,244,241,0.18)"
              strokeWidth="0.75"
            />
            <path
              d="M24 30.2C24 30.2 17.6 26.1 17.6 21.6C17.6 19.5 19.2 18 21.1 18C22.4 18 23.4 18.7 24 19.7C24.6 18.7 25.6 18 26.9 18C28.8 18 30.4 19.5 30.4 21.6C30.4 26.1 24 30.2 24 30.2Z"
              stroke="#F9F4F1"
              strokeWidth="1.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      ) : (
        <div className="relative z-10 mt-1.5 flex flex-col justify-between min-h-[54px] md:min-h-[62px]">
          <div className="flex items-baseline justify-between">
            <span
              className={[
                "font-serif text-[2rem] md:text-[2.25rem] leading-none font-medium tracking-tight transition-colors",
                isLocked ? "text-muted-meta/55" : "text-espresso-plum",
              ].join(" ")}
            >
              {day.day}
            </span>
            {!isLocked && (hasShaurya || hasShahee) && (
              <span className="font-sans text-[9px] uppercase tracking-[0.14em] text-muted-meta/80">
                {day.weekdayLabel}
              </span>
            )}
          </div>

          <div className="mt-2 flex items-center justify-between gap-1">
            {isLocked ? (
              <span className="font-sans text-[9.5px] uppercase tracking-[0.12em] text-muted-meta/70">
                Unlocks Dec {day.day}
              </span>
            ) : day.isToday ? (
              <span className="font-sans text-[9.5px] font-medium uppercase tracking-[0.14em] text-wax-seal">
                {hasBoth ? "Both Marked" : "Today"}
              </span>
            ) : !day.isDateUnlocked && isPreviewUnlocked ? (
              <span className="font-sans text-[9.5px] uppercase tracking-[0.12em] text-snowman-slate">
                Preview
              </span>
            ) : hasBoth ? (
              <span className="font-sans text-[9.5px] uppercase tracking-[0.12em] text-shahee-rose">
                Shared
              </span>
            ) : hasShaurya ? (
              <span className="font-sans text-[9.5px] uppercase tracking-[0.1em] text-snowman-slate">
                Snowman
              </span>
            ) : hasShahee ? (
              <span className="font-sans text-[9.5px] uppercase tracking-[0.1em] text-shahee-rose">
                Shahee
              </span>
            ) : (
              <span className="font-sans text-[9.5px] uppercase tracking-[0.12em] text-muted-meta/65 opacity-0 group-hover:opacity-100 transition-opacity">
                Open
              </span>
            )}
          </div>
        </div>
      )}

      {/* Hand-drawn SVG Dual Fountain-Pen Cross-Off Overlay */}
      {!isLocked && (hasShaurya || hasShahee) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-6 bottom-8 z-10"
        >
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="h-full w-full ink-multiply"
          >
            {/* Shaurya's diagonal frost-slate stroke (top-left to bottom-right) */}
            {hasShaurya && (
              <path
                ref={shauryaStrokeRef}
                d="M14 16 C 36 40, 62 58, 86 82"
                fill="none"
                stroke="#5B6B7C"
                strokeWidth={isFeaturedDec29 ? "2.5" : "2.6"}
                strokeLinecap="round"
                strokeOpacity="0.82"
                vectorEffect="non-scaling-stroke"
              />
            )}

            {/* Shahee's complementary diagonal antique-rose stroke (top-right to bottom-left) */}
            {hasShahee && (
              <path
                ref={shaheeStrokeRef}
                d="M86 15 C 63 38, 39 60, 15 82"
                fill="none"
                stroke="#B96B73"
                strokeWidth={isFeaturedDec29 ? "2.5" : "2.6"}
                strokeLinecap="round"
                strokeOpacity="0.84"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>
        </div>
      )}
    </button>
  );
}
