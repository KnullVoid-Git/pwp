import type { CalendarDayView, CalendarStateView } from "../types/calendar";
import { DayTile } from "./DayTile";

export interface CalendarGridProps {
  state: CalendarStateView;
  onSelectDay: (day: CalendarDayView, element: HTMLElement) => void;
  onOpenFinale: () => void;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function CalendarGrid({
  state,
  onSelectDay,
  onOpenFinale,
}: CalendarGridProps) {
  const days1To28 = state.days.filter((d) => d.day >= 1 && d.day <= 28);
  const day29 = state.days.find((d) => d.day === 29) ?? null;

  const isShauryaPreview = state.role === "shaurya" && state.previewMode;
  const canOpenFinale = state.tributeAvailable || isShauryaPreview;

  return (
    <section
      aria-label="December 2026 Birthday Countdown Calendar"
      className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16"
    >
      {/* Mobile Colophon Strip (< md) */}
      <div className="md:hidden mb-3.5 letterpress-debossed stationery-inner-rule rounded-sm px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <p className="font-sans text-[10px] uppercase tracking-[0.18em] text-muted-meta">
            Colophon · Dec 1–29
          </p>
          <p className="font-serif italic text-base text-espresso-plum mt-0.5">
            For Shahee · Twenty-Nine Days Leading to Your Day
          </p>
        </div>
        <RoseSprigIcon className="text-shahee-rose/80 shrink-0" />
      </div>

      {/* Desktop Weekday Header (Mon - Sun for Dec 2026) */}
      <div
        className="hidden md:grid md:grid-cols-7 gap-3.5 mb-2.5 px-0.5"
        aria-hidden="true"
      >
        {WEEKDAYS.map((weekday) => (
          <div
            key={weekday}
            className="text-center font-sans text-[11px] uppercase tracking-[0.2em] text-muted-meta py-1 border-b border-hairline-rule/75"
          >
            {weekday}
          </div>
        ))}
      </div>

      {/* Calendar Grid: 3-col on mobile, 7-col calendar-accurate on desktop */}
      <div className="grid grid-cols-3 md:grid-cols-7 gap-3 md:gap-3.5 items-stretch">
        {/* Week 1 Monday Slot (Dec 1, 2026 is Tuesday): Engraved Colophon Card */}
        <div className="hidden md:flex md:flex-col md:justify-between letterpress-debossed stationery-inner-rule rounded-sm p-3.5 min-h-[128px]">
          <div className="flex items-center justify-between text-muted-meta">
            <span className="font-sans text-[9px] uppercase tracking-[0.18em]">
              Nov 30
            </span>
            <RoseSprigIcon className="text-shahee-rose/75" />
          </div>
          <div className="my-auto py-2">
            <p className="font-serif italic text-[15px] leading-snug text-espresso-plum">
              For Shahee
            </p>
            <p className="font-sans text-[11px] leading-relaxed text-muted-meta mt-1">
              Twenty-Nine Days Leading to Your Day
            </p>
          </div>
          <div className="font-sans text-[9px] uppercase tracking-[0.16em] text-muted-meta/75">
            Dec 2026
          </div>
        </div>

        {/* Days 1 to 28 */}
        {days1To28.map((day) => (
          <DayTile
            key={day.day}
            day={day}
            currentRole={state.role}
            previewMode={state.previewMode}
            onSelectDay={onSelectDay}
          />
        ))}

        {/* Mobile Row 10 Balance Plate beside Day 28 (hidden on md+) */}
        <div className="md:hidden col-span-2 letterpress-debossed stationery-inner-rule rounded-sm p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="font-sans text-[10px] uppercase tracking-[0.16em] text-muted-meta">
              Countdown Eve
            </span>
            <SnowmanMarkIcon className="text-snowman-slate/80" />
          </div>
          <div>
            <p className="font-serif italic text-base text-espresso-plum leading-snug">
              One sleep until December 29
            </p>
            <p className="font-sans text-[11px] text-muted-meta mt-0.5 tabular-nums">
              {state.bothCrossedCount} of {state.totalDays} days crossed together
            </p>
          </div>
        </div>

        {/* Week 5: Dec 29 Heirloom Birthday Reel Centerpiece (col-span-3 mobile, md:col-span-2 desktop) */}
        {day29 && (
          <div className="col-span-3 md:col-span-2 flex flex-col gap-2 h-full">
            <div className="flex-1 flex flex-col h-full">
              <DayTile
                day={day29}
                currentRole={state.role}
                previewMode={state.previewMode}
                isFeaturedDec29={true}
                onSelectDay={onSelectDay}
              />
            </div>

            {canOpenFinale && (
              <button
                type="button"
                onClick={onOpenFinale}
                className="w-full py-2 px-3 rounded-sm bg-wax-seal text-canvas-cotton font-sans text-[11px] uppercase tracking-[0.16em] font-medium shadow-[var(--shadow-wax-seal)] hover:bg-[#6A2833] active:scale-[0.99] transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <FilmReelIcon />
                <span>
                  {state.tributeAvailable
                    ? "Play Birthday Reel"
                    : "Preview Birthday Reel"}
                </span>
              </button>
            )}
          </div>
        )}

        {/* Week 5 Remaining 4 Columns (md:col-span-4): Keepsake Legend & Progress Plate */}
        <aside
          aria-label="Keepsake legend and progress"
          className="col-span-3 md:col-span-4 letterpress-card paper-grain stationery-inner-rule rounded-sm p-4 sm:p-5 flex flex-col justify-between gap-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div>
              <p className="font-sans text-[10px] uppercase tracking-[0.2em] text-muted-meta">
                Keepsake Legend &amp; Progress
              </p>
              <h2 className="font-serif text-xl sm:text-2xl font-medium text-espresso-plum mt-0.5">
                Two Marks, One Shared December
              </h2>
            </div>

            {/* Shared Progress Badge */}
            <div className="inline-flex items-center gap-2.5 self-start rounded-sm bg-debossed-well/80 border border-hairline-rule px-3 py-1.5">
              <span className="font-serif text-xl font-medium text-wax-seal tabular-nums leading-none">
                {state.bothCrossedCount}
              </span>
              <span className="font-sans text-[11px] text-muted-meta leading-tight">
                of {state.totalDays} days
                <br />
                crossed together
              </span>
            </div>
          </div>

          {/* Dual-Stroke Explanation */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-hairline-rule/80">
            <div className="flex items-start gap-2.5">
              <span className="w-7 h-7 rounded-sm bg-snowman-slate/[0.08] border border-snowman-slate/30 flex items-center justify-center shrink-0 mt-0.5">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 14 14"
                  fill="none"
                  stroke="#5B6B7C"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M2.5 2.5 11.5 11.5" />
                </svg>
              </span>
              <div>
                <p className="font-sans text-xs font-medium text-espresso-plum">
                  Snowman&rsquo;s Stroke
                </p>
                <p className="font-sans text-[11px] text-muted-meta tabular-nums">
                  {state.crossedByShauryaCount} crossed · Frost-slate ink
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="w-7 h-7 rounded-sm bg-soft-blush border border-shahee-rose/35 flex items-center justify-center shrink-0 mt-0.5">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 14 14"
                  fill="none"
                  stroke="#B96B73"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M11.5 2.5 2.5 11.5" />
                </svg>
              </span>
              <div>
                <p className="font-sans text-xs font-medium text-espresso-plum">
                  Shahee&rsquo;s Stroke
                </p>
                <p className="font-sans text-[11px] text-muted-meta tabular-nums">
                  {state.crossedByShaheeCount} crossed · Antique rose ink
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="w-7 h-7 rounded-sm bg-soft-blush/90 border border-wax-seal/35 flex items-center justify-center shrink-0 mt-0.5">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 14 14"
                  fill="none"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  className="ink-multiply"
                  aria-hidden="true"
                >
                  <path d="M2.5 2.5 11.5 11.5" stroke="#5B6B7C" />
                  <path d="M11.5 2.5 2.5 11.5" stroke="#B96B73" />
                </svg>
              </span>
              <div>
                <p className="font-sans text-xs font-medium text-espresso-plum">
                  Shared × Memory
                </p>
                <p className="font-sans text-[11px] text-muted-meta">
                  Both marks woven together
                </p>
              </div>
            </div>
          </div>

          {/* Dec 29 Cinema Reel Teaser Bar */}
          <div className="pt-2.5 border-t border-hairline-rule/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-wax-seal/10 text-wax-seal flex items-center justify-center shrink-0">
                <FilmReelIcon />
              </span>
              <p className="font-sans text-xs text-espresso-plum/90">
                {state.tributeAvailable ? (
                  <span>
                    <strong className="font-medium text-wax-seal">
                      December 29 Cinema Reel
                    </strong>{" "}
                    is unsealed and ready to play.
                  </span>
                ) : isShauryaPreview ? (
                  <span>
                    <strong className="font-medium text-snowman-slate">
                      Preview Active:
                    </strong>{" "}
                    Inspect the December 29 Birthday Reel stage.
                  </span>
                ) : (
                  <span>
                    <strong className="font-medium text-espresso-plum">
                      December 29 Cinema Reel:
                    </strong>{" "}
                    Our birthday movie &amp; photo montage unlocks on your day.
                  </span>
                )}
              </p>
            </div>

            {canOpenFinale ? (
              <button
                type="button"
                onClick={onOpenFinale}
                className="self-start sm:self-auto shrink-0 px-3.5 py-1.5 rounded-sm border border-wax-seal/45 bg-soft-blush/80 text-wax-seal font-sans text-[11px] uppercase tracking-[0.14em] font-medium hover:bg-wax-seal hover:text-canvas-cotton transition-colors cursor-pointer"
              >
                Open Cinema Stage
              </button>
            ) : (
              <span className="self-start sm:self-auto shrink-0 px-3 py-1 rounded-sm bg-debossed-well text-muted-meta font-sans text-[10px] uppercase tracking-[0.15em]">
                Unlocks Dec 29
              </span>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}

function RoseSprigIcon({ className = "" }: { className?: string }) {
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
      className={className}
      aria-hidden="true"
    >
      <path d="M9 14.5S3.5 11 3.5 6.8a3 3 0 0 1 5.5-1.7A3 3 0 0 1 14.5 6.8C14.5 11 9 14.5 9 14.5Z" />
      <path d="M9 5.5c.6.75.6 1.75 0 2.5" />
    </svg>
  );
}

function SnowmanMarkIcon({ className = "" }: { className?: string }) {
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
      className={className}
      aria-hidden="true"
    >
      <circle cx="9" cy="5.8" r="2.1" />
      <circle cx="9" cy="11.8" r="3.2" />
      <path d="M6.5 3.7h5" />
    </svg>
  );
}

function FilmReelIcon() {
  return (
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
      <rect x="2.5" y="3.8" width="13" height="10.4" rx="1.5" />
      <path d="M7.5 6.8 11.5 9l-4 2.2V6.8Z" />
    </svg>
  );
}
