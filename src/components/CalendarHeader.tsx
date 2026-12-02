import { useEffect, useState } from "react";
import type { AudioSettings, CalendarStateView } from "../types/calendar";

export interface CalendarHeaderProps {
  state: CalendarStateView;
  audio: AudioSettings;
  onToggleMute: () => void;
  onSwitchVisitor: () => void;
  onTogglePreviewMode: () => void;
  onOpenDesk: () => void;
}

interface CountdownSnapshot {
  status: "counting" | "birthday" | "after";
  days: number;
  hours: number;
  minutes: number;
}

const DEC_29_IST_TARGET_MS = Date.parse("2026-12-29T00:00:00+05:30");

function getIstDateIso(nowMs: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(nowMs));
}

function computeCountdown(nowMs: number): CountdownSnapshot {
  const istDate = getIstDateIso(nowMs);
  if (istDate === "2026-12-29") {
    return { status: "birthday", days: 0, hours: 0, minutes: 0 };
  }

  const diffMs = DEC_29_IST_TARGET_MS - nowMs;
  if (diffMs <= 0) {
    return { status: "after", days: 0, hours: 0, minutes: 0 };
  }

  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  return { status: "counting", days, hours, minutes };
}

function padTwo(value: number): string {
  return String(value).padStart(2, "0");
}

export function CalendarHeader({
  state,
  audio,
  onToggleMute,
  onSwitchVisitor,
  onTogglePreviewMode,
  onOpenDesk,
}: CalendarHeaderProps) {
  const [countdown, setCountdown] = useState<CountdownSnapshot>(() =>
    computeCountdown(Date.now())
  );

  useEffect(() => {
    setCountdown(computeCountdown(Date.now()));
    const interval = window.setInterval(() => {
      setCountdown(computeCountdown(Date.now()));
    }, 15_000);
    return () => window.clearInterval(interval);
  }, []);

  const isShaurya = state.role === "shaurya";
  const isShahee = state.role === "shahee";

  const countdownLabel =
    countdown.status === "birthday"
      ? "Today is Shahee's Birthday!"
      : countdown.status === "after"
        ? "December 29 Keepsake Unlocked"
        : `${countdown.days}d · ${padTwo(countdown.hours)}h · ${padTwo(countdown.minutes)}m to Dec 29`;

  return (
    <header className="relative z-20 w-full">
      {/* Mobile Sticky Compact Bar (< md) */}
      <div className="md:hidden sticky top-0 z-30 bg-canvas-cotton/95 border-b border-hairline-rule px-4 py-2.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onSwitchVisitor}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-sans font-medium border transition-colors cursor-pointer ${
              isShahee
                ? "bg-soft-blush border-shahee-rose/45 text-espresso-plum"
                : isShaurya
                  ? "bg-snowman-slate/[0.09] border-snowman-slate/45 text-espresso-plum"
                  : "bg-raised-card border-hairline-rule text-muted-meta"
            }`}
          >
            {isShaurya ? (
              <svg
                width="12"
                height="12"
                viewBox="0 0 18 18"
                fill="none"
                stroke="#5B6B7C"
                strokeWidth="1.4"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="9" cy="5.6" r="2.2" />
                <circle cx="9" cy="11.8" r="3.4" />
              </svg>
            ) : (
              <svg
                width="12"
                height="12"
                viewBox="0 0 18 18"
                fill="none"
                stroke="#B96B73"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 14.8S3.2 11.2 3.2 6.8a3.2 3.2 0 0 1 5.8-1.85A3.2 3.2 0 0 1 14.8 6.8c0 4.4-5.8 8-5.8 8Z" />
              </svg>
            )}
            <span>
              {isShahee
                ? "Shahee"
                : isShaurya
                  ? "Snowman"
                  : "Sign In"}
            </span>
          </button>

          <span
            className={`font-sans text-[11px] tabular-nums truncate ${
              countdown.status === "birthday"
                ? "font-medium text-wax-seal"
                : "text-muted-meta"
            }`}
          >
            {countdownLabel}
          </span>

          <div className="flex items-center gap-1.5">
            {isShaurya && (
              <>
                <button
                  type="button"
                  onClick={onTogglePreviewMode}
                  aria-pressed={state.previewMode}
                  title="Toggle Preview Mode"
                  className={`px-2 py-1 rounded-sm border font-sans text-[10px] uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                    state.previewMode
                      ? "bg-snowman-slate text-canvas-cotton border-snowman-slate"
                      : "bg-raised-card text-snowman-slate border-hairline-rule"
                  }`}
                >
                  {state.previewMode ? "Prev" : "Live"}
                </button>
                <button
                  type="button"
                  onClick={onOpenDesk}
                  aria-label="Open Snowman Desk"
                  className="px-2 py-1 rounded-sm bg-wax-seal text-canvas-cotton font-sans text-[10px] uppercase tracking-[0.12em] cursor-pointer"
                >
                  Desk
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={audio.muted ? "Unmute sound effects" : "Mute sound effects"}
              aria-pressed={audio.muted}
              className="w-7 h-7 flex items-center justify-center rounded-sm border border-hairline-rule bg-raised-card text-espresso-plum hover:border-shahee-rose/50 transition-colors cursor-pointer"
            >
              <MuteIcon muted={audio.muted} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Editorial Masthead */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-5">
        {/* Top Hairline Meta Strip */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-3 border-b border-hairline-rule text-[11px] font-sans text-muted-meta">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="uppercase tracking-[0.2em] font-medium text-espresso-plum/85">
              December 2026
            </span>
            <span className="text-hairline-rule" aria-hidden="true">
              ·
            </span>
            <span
              className={`tabular-nums ${
                countdown.status === "birthday"
                  ? "font-medium text-wax-seal"
                  : "text-muted-meta"
              }`}
            >
              {countdownLabel}
            </span>
          </div>

          {/* Day Progress + Delicate Snowman & Rose Dot Legend */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="uppercase tracking-[0.14em] tabular-nums text-espresso-plum/80">
              Day {state.unlockedUpToDay} of {state.totalDays}
            </span>
            <span className="text-hairline-rule" aria-hidden="true">
              ·
            </span>
            <span
              className="inline-flex items-center gap-1.5 tabular-nums"
              title="Days crossed by Shahee"
            >
              <span
                className="w-2 h-2 rounded-full bg-shahee-rose inline-block"
                aria-hidden="true"
              />
              <span>{state.crossedByShaheeCount} Shahee</span>
            </span>
            <span
              className="inline-flex items-center gap-1.5 tabular-nums"
              title="Days crossed by Snowman"
            >
              <span
                className="w-2 h-2 rounded-full bg-snowman-slate inline-block"
                aria-hidden="true"
              />
              <span>{state.crossedByShauryaCount} Snowman</span>
            </span>
            <span
              className="inline-flex items-center gap-1 tabular-nums text-wax-seal font-medium"
              title="Days crossed together"
            >
              <span aria-hidden="true">×</span>
              <span>{state.bothCrossedCount} together</span>
            </span>
          </div>
        </div>

        {/* Masthead Title + Desktop Controls */}
        <div className="pt-5 sm:pt-6 flex flex-col md:flex-row md:items-end md:justify-between gap-5">
          <div className="max-w-2xl">
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.35rem] leading-[1.06] font-normal text-espresso-plum tracking-[-0.01em]">
              Twenty-Nine Days{" "}
              <span className="italic font-medium text-wax-seal/95">
                of December
              </span>
            </h1>
            <p className="mt-2.5 font-sans text-sm leading-relaxed text-muted-meta flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span>For Shahee — with every day,</span>
              <span className="inline-block mt-0.5 sm:mt-0 font-script text-xl sm:text-[1.35rem] text-shahee-rose leading-relaxed">
                Your Snowman Lovess youu!!
              </span>
            </p>
          </div>

          {/* Right Controls (visible on md+; mobile controls stay in sticky bar above, with optional Shaurya status line) */}
          <div className="hidden md:flex flex-wrap items-center justify-end gap-2.5 shrink-0">
            {/* Visitor Pill */}
            <button
              type="button"
              onClick={onSwitchVisitor}
              title="Switch visitor"
              className={`inline-flex items-center gap-2 rounded-sm px-3.5 py-2 border font-sans text-xs font-medium transition-all cursor-pointer ${
                isShahee
                  ? "bg-soft-blush/85 border-shahee-rose/45 text-espresso-plum hover:border-shahee-rose"
                  : isShaurya
                    ? "bg-snowman-slate/[0.08] border-snowman-slate/45 text-espresso-plum hover:border-snowman-slate"
                    : "letterpress-card text-espresso-plum hover:border-shahee-rose/50"
              }`}
            >
              {isShaurya ? (
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 18 18"
                  fill="none"
                  stroke="#5B6B7C"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <circle cx="9" cy="5.6" r="2.2" />
                  <circle cx="9" cy="11.8" r="3.4" />
                  <path d="M6.4 3.5h5.2" />
                </svg>
              ) : (
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 18 18"
                  fill="none"
                  stroke="#B96B73"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 14.8S3.2 11.2 3.2 6.8a3.2 3.2 0 0 1 5.8-1.85A3.2 3.2 0 0 1 14.8 6.8c0 4.4-5.8 8-5.8 8Z" />
                </svg>
              )}
              <span>
                {isShahee
                  ? "Visiting as Shahee"
                  : isShaurya
                    ? "Visiting as Snowman"
                    : "Select Visitor"}
              </span>
              <span className="text-[10px] uppercase tracking-[0.14em] text-muted-meta pl-1 border-l border-hairline-rule">
                Switch
              </span>
            </button>

            {/* Shaurya-only Controls */}
            {isShaurya && (
              <>
                <button
                  type="button"
                  onClick={onTogglePreviewMode}
                  aria-pressed={state.previewMode}
                  title="Preview locked future dates without changing Shahee's view"
                  className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-2 border font-sans text-xs transition-colors cursor-pointer ${
                    state.previewMode
                      ? "bg-snowman-slate text-canvas-cotton border-snowman-slate"
                      : "letterpress-card text-snowman-slate hover:border-snowman-slate/60"
                  }`}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 18 18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M1.5 9c1-2.9 3.9-5 7.5-5s6.5 2.1 7.5 5c-1 2.9-3.9 5-7.5 5S2.5 11.9 1.5 9Z" />
                    <circle cx="9" cy="9" r="2.2" />
                  </svg>
                  <span>
                    Preview Mode: {state.previewMode ? "On" : "Off"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenDesk}
                  className="inline-flex items-center gap-1.5 rounded-sm px-3.5 py-2 bg-wax-seal text-canvas-cotton font-sans text-xs font-medium shadow-[var(--shadow-wax-seal)] hover:bg-[#6A2833] transition-colors cursor-pointer"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 18 18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12.8 2.8a1.9 1.9 0 0 1 2.7 2.7L6.3 14.7l-3.4.7.7-3.4 9.2-9.2Z" />
                  </svg>
                  <span>Snowman Desk</span>
                </button>
              </>
            )}

            {/* Mute / Unmute */}
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={audio.muted ? "Unmute sound effects" : "Mute sound effects"}
              aria-pressed={audio.muted}
              title={audio.muted ? "Unmute sound" : "Mute sound"}
              className="letterpress-card w-9 h-9 flex items-center justify-center rounded-sm text-espresso-plum hover:border-shahee-rose/55 transition-colors cursor-pointer"
            >
              <MuteIcon muted={audio.muted} />
            </button>
          </div>
        </div>

        {/* Delicate 29-Stitch Hairline Progress */}
        <div className="mt-4 flex items-center gap-1" aria-hidden="true">
          {Array.from({ length: state.totalDays }, (_, idx) => {
            const dayNum = idx + 1;
            const dayView = state.days[idx];
            const both = dayView?.crossStatus === "both";
            const shaheeOnly = dayView?.crossStatus === "shahee_only";
            const shauryaOnly = dayView?.crossStatus === "shaurya_only";
            const unlocked = dayView?.isDateUnlocked ?? dayNum <= state.unlockedUpToDay;

            let toneClass = "bg-hairline-rule/75";
            if (both) {
              toneClass = "bg-wax-seal/80";
            } else if (shaheeOnly) {
              toneClass = "bg-shahee-rose/85";
            } else if (shauryaOnly) {
              toneClass = "bg-snowman-slate/85";
            } else if (unlocked) {
              toneClass = "bg-dusty-blush";
            }

            return (
              <span
                key={dayNum}
                className={`h-[3px] flex-1 rounded-full transition-colors ${toneClass}`}
              />
            );
          })}
        </div>
      </div>
    </header>
  );
}

function MuteIcon({ muted }: { muted: boolean }) {
  if (muted) {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 18 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M8.5 4.2 5.2 7H2.8v4h2.4l3.3 2.8V4.2Z" />
        <path d="m12 7 3.5 4M15.5 7 12 11" />
      </svg>
    );
  }

  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8.5 4.2 5.2 7H2.8v4h2.4l3.3 2.8V4.2Z" />
      <path d="M11.8 6.8a3.3 3.3 0 0 1 0 4.4" />
      <path d="M13.9 4.9a6 6 0 0 1 0 8.2" />
    </svg>
  );
}
