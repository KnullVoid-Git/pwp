import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type {
  CalendarDayView,
  CalendarStateView,
  TributeManifestView,
} from "../types/calendar";

gsap.registerPlugin(useGSAP);

export interface SnowmanDeskDrawerProps {
  isOpen: boolean;
  state: CalendarStateView;
  tribute: TributeManifestView | null;
  onClose: () => void;
  onTogglePreviewMode: () => void;
  onUpdateDay: (
    day: number,
    title: string,
    message: string,
    photoFile?: File | null,
    photoUrl?: string | null
  ) => Promise<void>;
  onUncrossDay: (
    day: number,
    target: "shaurya" | "shahee" | "both"
  ) => Promise<void>;
  onUpdateTribute: (payload: {
    headline: string;
    finaleMessage: string;
    videoFile?: File | null;
    videoUrl?: string | null;
    audioFile?: File | null;
    audioUrl?: string | null;
    photos: Array<{ file?: File | null; url?: string | null; caption: string }>;
  }) => Promise<void>;
  isConvexConnected: boolean;
}

type DeskTab = "letters" | "reel" | "sync";

interface MontageDraftRow {
  id: string;
  file: File | null;
  previewObjectUrl: string | null;
  url: string;
  caption: string;
}

const SIGN_OFF_TEXT = "Your Snowman Lovess youu!!";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function makeRowId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function stripTrailingSignOff(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  if (trimmed.endsWith(SIGN_OFF_TEXT)) {
    return trimmed.slice(0, trimmed.length - SIGN_OFF_TEXT.length).trimEnd();
  }
  return trimmed;
}

export function SnowmanDeskDrawer({
  isOpen,
  state,
  tribute,
  onClose,
  onTogglePreviewMode,
  onUpdateDay,
  onUncrossDay,
  onUpdateTribute,
  isConvexConnected,
}: SnowmanDeskDrawerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  const [activeTab, setActiveTab] = useState<DeskTab>("letters");

  // --- Tab 1: Daily Letters (1-29) state ---
  const initialDay = useMemo(() => {
    const today = state.days.find((d) => d.isToday);
    if (today) return today.day;
    return Math.min(Math.max(state.unlockedUpToDay || 1, 1), 29);
  }, [state.days, state.unlockedUpToDay]);

  const [selectedDay, setSelectedDay] = useState<number>(initialDay);
  const [dayTitle, setDayTitle] = useState("");
  const [dayMessage, setDayMessage] = useState("");
  const [dayPhotoUrl, setDayPhotoUrl] = useState("");
  const [dayPhotoFile, setDayPhotoFile] = useState<File | null>(null);
  const [dayPhotoObjectUrl, setDayPhotoObjectUrl] = useState<string | null>(null);
  const [daySaving, setDaySaving] = useState(false);
  const [uncrossTargetLoading, setUncrossTargetLoading] = useState<
    "shaurya" | "shahee" | "both" | null
  >(null);
  const [dayFeedback, setDayFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // --- Tab 2: Dec 29 Birthday Reel state ---
  const [headline, setHeadline] = useState("");
  const [finaleMessage, setFinaleMessage] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [montageRows, setMontageRows] = useState<MontageDraftRow[]>([]);
  const [tributeSaving, setTributeSaving] = useState(false);
  const [tributeFeedback, setTributeFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const wasOpenRef = useRef(false);
  const lastSyncedDayRef = useRef<number | null>(null);
  const lastDayReadableRef = useRef(false);
  const wasReelUnlockedRef = useRef(false);
  const montageRowsRef = useRef<MontageDraftRow[]>([]);
  montageRowsRef.current = montageRows;

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      if (dayPhotoObjectUrl) URL.revokeObjectURL(dayPhotoObjectUrl);
      for (const row of montageRowsRef.current) {
        if (row.previewObjectUrl) URL.revokeObjectURL(row.previewObjectUrl);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load selected day & tribute fields when drawer opens, day changes, or Preview Mode un-redacts them
  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      lastSyncedDayRef.current = null;
      lastDayReadableRef.current = false;
      wasReelUnlockedRef.current = false;
      return;
    }

    const justOpened = !wasOpenRef.current;
    const dayChanged = lastSyncedDayRef.current !== selectedDay;

    const dayEntry: CalendarDayView | undefined = state.days.find(
      (d) => d.day === selectedDay
    );
    const isDayReadable = Boolean(
      dayEntry &&
        (dayEntry.isDateUnlocked ||
          (state.previewMode && dayEntry.message !== null))
    );
    const dayJustUnredacted = !lastDayReadableRef.current && isDayReadable;

    if (justOpened || dayChanged || dayJustUnredacted) {
      setDayTitle(dayEntry?.title ?? "");
      setDayMessage(dayEntry?.message ?? "");
      setDayPhotoUrl(dayEntry?.photoUrl ?? "");
      setDayPhotoFile(null);
      setDayPhotoObjectUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setDayFeedback(null);
      lastSyncedDayRef.current = selectedDay;
    }
    lastDayReadableRef.current = isDayReadable;

    const isReelUnlocked = Boolean(tribute?.isUnlocked);
    const reelJustUnlocked = !wasReelUnlockedRef.current && isReelUnlocked;

    if (justOpened || reelJustUnlocked) {
      // Populate Dec 29 Birthday Reel draft when drawer opens or Preview Mode un-redacts tribute
      setHeadline(tribute?.headline ?? "Twenty-Nine Days of December");
      setFinaleMessage(tribute?.finaleMessage ?? "");
      setVideoUrl(tribute?.videoUrl ?? "");
      setVideoFile(null);
      setAudioUrl(tribute?.audioUrl ?? "");
      setAudioFile(null);
      setTributeFeedback(null);

      setMontageRows((prev) => {
        for (const r of prev) {
          if (r.previewObjectUrl) URL.revokeObjectURL(r.previewObjectUrl);
        }
        return (tribute?.photos ?? []).map((p) => ({
          id: makeRowId(),
          file: null,
          previewObjectUrl: null,
          url: p.url ?? "",
          caption: p.caption ?? "",
        }));
      });
    }
    wasReelUnlockedRef.current = isReelUnlocked;
    wasOpenRef.current = true;
  }, [isOpen, selectedDay, state.days, state.previewMode, tribute]);

  // Body scroll lock & Escape key handler
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  // GSAP slide-over drawer entrance
  useGSAP(
    () => {
      if (!isOpen) return;
      const reduced = prefersReducedMotion();

      if (reduced) {
        gsap.set(backdropRef.current, { opacity: 1 });
        gsap.set(drawerRef.current, { x: 0, opacity: 1 });
        return;
      }

      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.fromTo(
        backdropRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.25 }
      ).fromTo(
        drawerRef.current,
        { x: "100%", opacity: 0.96 },
        { x: "0%", opacity: 1, duration: 0.38 },
        "-=0.18"
      );
    },
    { scope: rootRef, dependencies: [isOpen] }
  );

  if (!isOpen) return null;

  const activeDayView = state.days.find((d) => d.day === selectedDay) ?? null;
  const isDayRedacted = Boolean(
    activeDayView &&
      !activeDayView.isDateUnlocked &&
      (!state.previewMode || activeDayView.message === null)
  );
  const isReelRedacted = Boolean(!tribute?.isUnlocked);
  const effectiveDayPhotoPreview =
    dayPhotoObjectUrl || (dayPhotoUrl.trim() ? dayPhotoUrl.trim() : null);

  const handleDayPhotoFileChange = (file: File | null) => {
    setDayPhotoFile(file);
    setDayPhotoObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return file ? URL.createObjectURL(file) : null;
    });
  };

  const handleClearDayPhoto = () => {
    setDayPhotoFile(null);
    setDayPhotoUrl("");
    setDayPhotoObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  };

  const handleSaveDay = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isDayRedacted) {
      setDayFeedback({
        type: "error",
        text: "Enable Preview Mode to load and edit date-locked future letters.",
      });
      return;
    }
    setDaySaving(true);
    setDayFeedback(null);
    try {
      await onUpdateDay(
        selectedDay,
        dayTitle.trim(),
        dayMessage.trim(),
        dayPhotoFile,
        dayPhotoUrl.trim() || null
      );
      setDayPhotoFile(null);
      setDayFeedback({
        type: "success",
        text: `Saved December ${selectedDay} stationery letter.`,
      });
    } catch (error) {
      setDayFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Could not save this day's letter.",
      });
    } finally {
      setDaySaving(false);
    }
  };

  const handleResetCross = async (target: "shaurya" | "shahee" | "both") => {
    setUncrossTargetLoading(target);
    setDayFeedback(null);
    try {
      await onUncrossDay(selectedDay, target);
      const label =
        target === "both"
          ? "both Snowman & Shahee"
          : target === "shaurya"
            ? "Snowman"
            : "Shahee";
      setDayFeedback({
        type: "success",
        text: `Reset cross-off mark for ${label} on December ${selectedDay}.`,
      });
    } catch (error) {
      setDayFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Could not reset cross-off state.",
      });
    } finally {
      setUncrossTargetLoading(null);
    }
  };

  const handleAddMontageRow = () => {
    setMontageRows((prev) => [
      ...prev,
      {
        id: makeRowId(),
        file: null,
        previewObjectUrl: null,
        url: "",
        caption: "",
      },
    ]);
  };

  const handleAddMultiplePhotos = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const additions: MontageDraftRow[] = Array.from(files).map((file) => ({
      id: makeRowId(),
      file,
      previewObjectUrl: URL.createObjectURL(file),
      url: "",
      caption: "",
    }));
    setMontageRows((prev) => [...prev, ...additions]);
  };

  const handleMontageFileChange = (id: string, file: File | null) => {
    setMontageRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        if (row.previewObjectUrl) URL.revokeObjectURL(row.previewObjectUrl);
        return {
          ...row,
          file,
          previewObjectUrl: file ? URL.createObjectURL(file) : null,
        };
      })
    );
  };

  const handleMontageFieldChange = (
    id: string,
    field: "url" | "caption",
    value: string
  ) => {
    setMontageRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveMontageRow = (id: string) => {
    setMontageRows((prev) => {
      const target = prev.find((r) => r.id === id);
      if (target?.previewObjectUrl) URL.revokeObjectURL(target.previewObjectUrl);
      return prev.filter((r) => r.id !== id);
    });
  };

  const handleMoveMontageRow = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= montageRows.length) return;
    setMontageRows((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, moved);
      return copy;
    });
  };

  const handleSaveTribute = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isReelRedacted) {
      setTributeFeedback({
        type: "error",
        text: "Enable Preview Mode to load and edit the Dec 29 Birthday Reel.",
      });
      return;
    }
    setTributeSaving(true);
    setTributeFeedback(null);
    try {
      await onUpdateTribute({
        headline: headline.trim(),
        finaleMessage: finaleMessage.trim(),
        videoFile,
        videoUrl: videoUrl.trim() || null,
        audioFile,
        audioUrl: audioUrl.trim() || null,
        photos: montageRows
          .filter((r) => r.file || r.url.trim().length > 0)
          .map((r) => ({
            file: r.file,
            url: r.url.trim() || null,
            caption: r.caption.trim(),
          })),
      });
      setVideoFile(null);
      setAudioFile(null);
      setTributeFeedback({
        type: "success",
        text: "Saved Dec 29 Birthday Reel & keepsake manifest.",
      });
    } catch (error) {
      setTributeFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Could not save Birthday Reel updates.",
      });
    } finally {
      setTributeSaving(false);
    }
  };

  const previewLetterBody = stripTrailingSignOff(dayMessage);
  const previewFinaleBody = stripTrailingSignOff(finaleMessage);

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="snowman-desk-title"
      className="fixed inset-0 z-50 flex justify-end"
    >
      {/* Warm Espresso-Plum Scrim */}
      <div
        ref={backdropRef}
        onClick={onClose}
        className="fixed inset-0 bg-[#2B2125]/55 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      {/* Stationery Drawer */}
      <aside
        ref={drawerRef}
        className="relative z-10 h-full w-full max-w-2xl bg-canvas-cotton paper-grain border-l border-hairline-rule shadow-[var(--shadow-keepsake-modal)] flex flex-col text-espresso-plum"
      >
        {/* Top Stationery Header */}
        <header className="shrink-0 px-5 sm:px-7 pt-5 pb-4 border-b border-hairline-rule bg-raised-card/90">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#5B6B7C]/12 border border-[#5B6B7C]/30 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-snowman-slate">
                  Shaurya Only · Snowman Desk
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] border ${
                    isConvexConnected
                      ? "bg-soft-blush text-wax-seal border-dusty-blush"
                      : "bg-debossed-well text-muted-meta border-hairline-rule"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isConvexConnected ? "bg-wax-seal" : "bg-snowman-slate"
                    }`}
                  />
                  {isConvexConnected ? "Convex Live" : "Local Preview"}
                </span>
              </div>
              <h2
                id="snowman-desk-title"
                className="font-serif text-2xl sm:text-3xl font-medium italic text-espresso-plum mt-1.5"
              >
                Snowman’s Writing Desk
              </h2>
              <p className="font-sans text-xs text-muted-meta mt-0.5">
                {state.currentDateIso} · {state.timezone} ·{" "}
                {state.unlockedUpToDay} of {state.totalDays} days unlocked
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Snowman Desk"
              className="shrink-0 w-9 h-9 rounded-full border border-hairline-rule bg-canvas-cotton hover:bg-debossed-well text-espresso-plum flex items-center justify-center transition-colors cursor-pointer"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          {/* 3 Clean Tabs */}
          <nav
            className="mt-4 grid grid-cols-3 gap-1.5 rounded-sm bg-debossed-well p-1 border border-hairline-rule"
            role="tablist"
            aria-label="Snowman Desk sections"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "letters"}
              onClick={() => setActiveTab("letters")}
              className={`px-2.5 py-2 rounded-xs text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "letters"
                  ? "bg-raised-card text-wax-seal shadow-xs border border-hairline-rule"
                  : "text-muted-meta hover:text-espresso-plum"
              }`}
            >
              Daily Letters (1–29)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "reel"}
              onClick={() => setActiveTab("reel")}
              className={`px-2.5 py-2 rounded-xs text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "reel"
                  ? "bg-raised-card text-wax-seal shadow-xs border border-hairline-rule"
                  : "text-muted-meta hover:text-espresso-plum"
              }`}
            >
              Dec 29 Birthday Reel
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "sync"}
              onClick={() => setActiveTab("sync")}
              className={`px-2.5 py-2 rounded-xs text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "sync"
                  ? "bg-raised-card text-wax-seal shadow-xs border border-hairline-rule"
                  : "text-muted-meta hover:text-espresso-plum"
              }`}
            >
              Sync &amp; Preview
            </button>
          </nav>
        </header>

        {/* Scrollable Desk Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-5">
          {/* ================= TAB 1: DAILY LETTERS (1-29) ================= */}
          {activeTab === "letters" && (
            <div className="space-y-5">
              {/* Day Selector Grid 1-29 */}
              <section className="letterpress-card rounded-sm p-4">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-meta">
                      Select Day (Dec 1 – 29)
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-muted-meta">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-snowman-slate" />
                      Snowman
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-shahee-rose" />
                      Shahee
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-5 sm:grid-cols-7 gap-1.5">
                  {Array.from({ length: 29 }, (_, idx) => {
                    const dayNum = idx + 1;
                    const dayObj = state.days.find((d) => d.day === dayNum);
                    const isSelected = selectedDay === dayNum;
                    const hasShaurya = Boolean(dayObj?.shauryaCrossedAt);
                    const hasShahee = Boolean(dayObj?.shaheeCrossedAt);
                    const hasContent = Boolean(
                      dayObj?.message && dayObj.message.trim().length > 0
                    );

                    return (
                      <button
                        key={dayNum}
                        type="button"
                        onClick={() => setSelectedDay(dayNum)}
                        className={`relative flex flex-col items-center justify-center py-2 px-1 rounded-xs border text-xs transition-all cursor-pointer ${
                          isSelected
                            ? "bg-wax-seal text-[#F9F4F1] border-wax-seal shadow-xs"
                            : dayNum === 29
                              ? "bg-soft-blush text-espresso-plum border-shahee-rose/50 hover:border-wax-seal"
                              : "bg-canvas-cotton text-espresso-plum border-hairline-rule hover:bg-debossed-well"
                        }`}
                      >
                        <span className="font-serif font-semibold text-sm leading-none">
                          {dayNum}
                        </span>
                        <div className="mt-1 flex items-center gap-1 h-1.5">
                          {hasShaurya && (
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isSelected ? "bg-[#F9F4F1]" : "bg-snowman-slate"
                              }`}
                            />
                          )}
                          {hasShahee && (
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isSelected ? "bg-[#E8C7C8]" : "bg-shahee-rose"
                              }`}
                            />
                          )}
                          {!hasShaurya && !hasShahee && hasContent && (
                            <span
                              className={`w-1 h-1 rounded-full ${
                                isSelected ? "bg-[#F9F4F1]/60" : "bg-muted-meta/45"
                              }`}
                            />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Selected Day Editor Form */}
              <form
                onSubmit={handleSaveDay}
                className="letterpress-card rounded-sm p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-hairline-rule">
                  <div>
                    <span className="font-sans text-[11px] uppercase tracking-[0.16em] text-wax-seal font-semibold">
                      {activeDayView?.dateLabel ?? `December ${selectedDay}`} ·{" "}
                      {activeDayView?.weekdayLabel ?? "December"}
                    </span>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-meta">
                      <span>
                        {activeDayView?.isDateUnlocked
                          ? "Unlocked on live calendar"
                          : "Locked until date arrives"}
                      </span>
                      {selectedDay === 29 && (
                        <span className="rounded-full bg-soft-blush px-2 py-0.5 text-[10px] text-wax-seal font-medium">
                          Birthday Finale
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedDay((d) => Math.max(1, d - 1))}
                      disabled={selectedDay <= 1}
                      className="px-2.5 py-1 rounded-xs border border-hairline-rule bg-canvas-cotton hover:bg-debossed-well disabled:opacity-40 text-xs cursor-pointer disabled:cursor-default"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDay((d) => Math.min(29, d + 1))}
                      disabled={selectedDay >= 29}
                      className="px-2.5 py-1 rounded-xs border border-hairline-rule bg-canvas-cotton hover:bg-debossed-well disabled:opacity-40 text-xs cursor-pointer disabled:cursor-default"
                    >
                      Next
                    </button>
                  </div>
                </div>

                {isDayRedacted && (
                  <div className="rounded-xs bg-soft-blush/75 border border-shahee-rose/45 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-espresso-plum leading-relaxed">
                      <p className="font-semibold text-wax-seal">
                        December {selectedDay} is currently date-locked
                      </p>
                      <p className="text-muted-meta mt-0.5">
                        Saved future letters stay redacted while Preview Mode is
                        off so nothing gets overwritten accidentally.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onTogglePreviewMode}
                      className="shrink-0 px-3.5 py-2 rounded-xs bg-wax-seal hover:bg-[#8E3A47] text-[#F9F4F1] text-[11px] font-medium uppercase tracking-[0.12em] shadow-[var(--shadow-wax-seal)] transition-colors cursor-pointer"
                    >
                      Enable Preview Mode
                    </button>
                  </div>
                )}

                <fieldset
                  disabled={isDayRedacted}
                  className={isDayRedacted ? "opacity-55 space-y-4" : "space-y-4"}
                >
                  {/* Title */}
                  <div>
                  <label
                    htmlFor="desk-day-title"
                    className="block font-sans text-xs font-medium text-espresso-plum mb-1.5"
                  >
                    Letter Title
                  </label>
                  <input
                    id="desk-day-title"
                    type="text"
                    value={dayTitle}
                    onChange={(e) => setDayTitle(e.target.value)}
                    placeholder={`e.g. Day ${selectedDay} — A Little Snowman Note`}
                    className="w-full rounded-xs border border-hairline-rule bg-canvas-cotton px-3 py-2 text-sm text-espresso-plum placeholder:text-muted-meta/60 focus:outline-none focus:border-wax-seal"
                  />
                </div>

                {/* Message */}
                <div>
                  <label
                    htmlFor="desk-day-message"
                    className="block font-sans text-xs font-medium text-espresso-plum mb-1.5"
                  >
                    Personal Note for Shahee
                  </label>
                  <textarea
                    id="desk-day-message"
                    rows={5}
                    value={dayMessage}
                    onChange={(e) => setDayMessage(e.target.value)}
                    placeholder="Write today's keepsake note..."
                    className="w-full rounded-xs border border-hairline-rule bg-canvas-cotton px-3 py-2.5 text-sm leading-relaxed text-espresso-plum placeholder:text-muted-meta/60 focus:outline-none focus:border-wax-seal resize-y"
                  />
                </div>

                {/* Live Sign-Off Preview */}
                <div className="rounded-xs bg-soft-blush/55 border border-dusty-blush/80 p-3.5 stationery-inner-rule">
                  <p className="font-sans text-[10px] uppercase tracking-[0.16em] text-muted-meta mb-1.5">
                    Live Stationery Preview
                  </p>
                  <p className="font-serif text-base text-espresso-plum whitespace-pre-line leading-relaxed">
                    {previewLetterBody ||
                      "Your sweet message will appear here in Cormorant Garamond..."}
                  </p>
                  <p className="font-script text-xl text-shahee-rose mt-2 text-right">
                    {SIGN_OFF_TEXT}
                  </p>
                </div>

                {/* Optional Day Photo */}
                <div className="rounded-xs bg-canvas-cotton border border-hairline-rule p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans text-xs font-medium text-espresso-plum">
                      Optional Day Keepsake Photo
                    </span>
                    {(effectiveDayPhotoPreview || dayPhotoFile) && (
                      <button
                        type="button"
                        onClick={handleClearDayPhoto}
                        className="text-xs text-wax-seal hover:underline cursor-pointer"
                      >
                        Remove photo
                      </button>
                    )}
                  </div>

                  {effectiveDayPhotoPreview && (
                    <div className="flex items-center gap-3">
                      <img
                        src={effectiveDayPhotoPreview}
                        alt={`Day ${selectedDay} preview`}
                        className="w-16 h-16 rounded-xs object-cover border border-hairline-rule shrink-0"
                      />
                      <div className="text-xs text-muted-meta min-w-0 truncate">
                        {dayPhotoFile
                          ? `Selected file: ${dayPhotoFile.name} (${formatFileSize(dayPhotoFile.size)})`
                          : "Attached photo URL"}
                      </div>
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <label className="flex items-center justify-center gap-2 rounded-xs border border-dashed border-shahee-rose/50 bg-raised-card px-3 py-2 text-xs font-medium text-espresso-plum hover:bg-soft-blush/40 transition-colors cursor-pointer">
                      <span>{dayPhotoFile ? "Replace Image File" : "Upload Image"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) =>
                          handleDayPhotoFileChange(e.target.files?.[0] ?? null)
                        }
                      />
                    </label>
                    <input
                      type="url"
                      value={dayPhotoUrl}
                      onChange={(e) => setDayPhotoUrl(e.target.value)}
                      placeholder="Or paste image URL (https://...)"
                      aria-label="Day photo URL"
                      className="w-full rounded-xs border border-hairline-rule bg-raised-card px-3 py-2 text-xs text-espresso-plum placeholder:text-muted-meta/60 focus:outline-none focus:border-wax-seal"
                    />
                  </div>
                </div>
                </fieldset>

                {/* Reset Cross-Off Testing Controls */}
                <div className="rounded-xs bg-debossed-well/70 border border-hairline-rule p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-sans text-xs font-medium text-espresso-plum">
                      Cross-Off State Controls (Testing)
                    </span>
                    <span className="font-sans text-[11px] text-muted-meta">
                      Status:{" "}
                      <strong className="font-medium text-espresso-plum">
                        {activeDayView?.crossStatus ?? "uncrossed"}
                      </strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={
                        uncrossTargetLoading !== null ||
                        !activeDayView?.shauryaCrossedAt
                      }
                      onClick={() => handleResetCross("shaurya")}
                      className="px-3 py-1.5 rounded-xs border border-snowman-slate/40 bg-raised-card hover:bg-canvas-cotton disabled:opacity-45 text-xs font-medium text-snowman-slate transition-colors cursor-pointer disabled:cursor-default"
                    >
                      {uncrossTargetLoading === "shaurya"
                        ? "Resetting..."
                        : "Reset Snowman"}
                    </button>
                    <button
                      type="button"
                      disabled={
                        uncrossTargetLoading !== null ||
                        !activeDayView?.shaheeCrossedAt
                      }
                      onClick={() => handleResetCross("shahee")}
                      className="px-3 py-1.5 rounded-xs border border-shahee-rose/45 bg-raised-card hover:bg-canvas-cotton disabled:opacity-45 text-xs font-medium text-shahee-rose transition-colors cursor-pointer disabled:cursor-default"
                    >
                      {uncrossTargetLoading === "shahee"
                        ? "Resetting..."
                        : "Reset Shahee"}
                    </button>
                    <button
                      type="button"
                      disabled={
                        uncrossTargetLoading !== null ||
                        (!activeDayView?.shauryaCrossedAt &&
                          !activeDayView?.shaheeCrossedAt)
                      }
                      onClick={() => handleResetCross("both")}
                      className="px-3 py-1.5 rounded-xs border border-wax-seal/40 bg-raised-card hover:bg-soft-blush disabled:opacity-45 text-xs font-medium text-wax-seal transition-colors cursor-pointer disabled:cursor-default"
                    >
                      {uncrossTargetLoading === "both"
                        ? "Resetting..."
                        : "Reset Both"}
                    </button>
                  </div>
                </div>

                {dayFeedback && (
                  <p
                    role="status"
                    className={`text-xs px-3 py-2 rounded-xs border ${
                      dayFeedback.type === "success"
                        ? "bg-soft-blush text-wax-seal border-dusty-blush"
                        : "bg-[#FCE8E8] text-[#8E2A33] border-[#E8B8BC]"
                    }`}
                  >
                    {dayFeedback.text}
                  </p>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={daySaving || isDayRedacted}
                    className="px-5 py-2.5 rounded-sm bg-wax-seal hover:bg-[#8E3A47] disabled:opacity-50 text-[#F9F4F1] text-xs font-medium uppercase tracking-[0.14em] shadow-[var(--shadow-wax-seal)] transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    {daySaving
                      ? "Saving Letter..."
                      : `Save Day ${selectedDay} Letter`}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ================= TAB 2: DEC 29 BIRTHDAY REEL ================= */}
          {activeTab === "reel" && (
            <form onSubmit={handleSaveTribute} className="space-y-5">
              {isReelRedacted && (
                <div className="rounded-sm bg-soft-blush/80 border border-shahee-rose/45 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-espresso-plum leading-relaxed">
                    <p className="font-semibold text-wax-seal">
                      Dec 29 Birthday Reel is hidden while Preview Mode is off
                    </p>
                    <p className="text-muted-meta mt-0.5">
                      Enable Preview Mode to load your saved finale message,
                      video, background music, and montage photos before editing.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onTogglePreviewMode}
                    className="shrink-0 px-3.5 py-2 rounded-xs bg-wax-seal hover:bg-[#8E3A47] text-[#F9F4F1] text-[11px] font-medium uppercase tracking-[0.12em] shadow-[var(--shadow-wax-seal)] transition-colors cursor-pointer"
                  >
                    Enable Preview Mode
                  </button>
                </div>
              )}

              <fieldset
                disabled={isReelRedacted}
                className={isReelRedacted ? "opacity-55 space-y-5" : "space-y-5"}
              >
              {/* Headline & Finale Message */}
              <section className="letterpress-card rounded-sm p-4 sm:p-5 space-y-4">
                <div>
                  <h3 className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-wax-seal">
                    Dec 29 Proscenium Copy
                  </h3>
                  <p className="font-sans text-xs text-muted-meta mt-0.5">
                    Shown inside the heirloom cinema keepsake modal on December 29.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="desk-tribute-headline"
                    className="block font-sans text-xs font-medium text-espresso-plum mb-1.5"
                  >
                    Screening Headline
                  </label>
                  <input
                    id="desk-tribute-headline"
                    type="text"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="Twenty-Nine Days of December"
                    className="w-full rounded-xs border border-hairline-rule bg-canvas-cotton px-3 py-2 text-sm text-espresso-plum placeholder:text-muted-meta/60 focus:outline-none focus:border-wax-seal"
                  />
                </div>

                <div>
                  <label
                    htmlFor="desk-tribute-message"
                    className="block font-sans text-xs font-medium text-espresso-plum mb-1.5"
                  >
                    Birthday Finale Letter
                  </label>
                  <textarea
                    id="desk-tribute-message"
                    rows={4}
                    value={finaleMessage}
                    onChange={(e) => setFinaleMessage(e.target.value)}
                    placeholder="Write your December 29 birthday keepsake message..."
                    className="w-full rounded-xs border border-hairline-rule bg-canvas-cotton px-3 py-2.5 text-sm leading-relaxed text-espresso-plum placeholder:text-muted-meta/60 focus:outline-none focus:border-wax-seal resize-y"
                  />
                  <div className="mt-2 rounded-xs bg-soft-blush/50 border border-dusty-blush/70 px-3 py-2">
                    <p className="font-serif text-sm text-espresso-plum whitespace-pre-line">
                      {previewFinaleBody ||
                        "Finale letter preview will end with your signature."}
                    </p>
                    <p className="font-script text-lg text-shahee-rose text-right mt-1">
                      {SIGN_OFF_TEXT}
                    </p>
                  </div>
                </div>
              </section>

              {/* Video & Soundtrack Media */}
              <section className="letterpress-card rounded-sm p-4 sm:p-5 space-y-4">
                <h3 className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-wax-seal">
                  Edited Birthday Film &amp; Music
                </h3>

                {/* Video */}
                <div className="rounded-xs bg-canvas-cotton border border-hairline-rule p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans text-xs font-medium text-espresso-plum">
                      Birthday Movie (MP4 / WebM / MOV)
                    </span>
                    {(videoFile || videoUrl.trim()) && (
                      <button
                        type="button"
                        onClick={() => {
                          setVideoFile(null);
                          setVideoUrl("");
                        }}
                        className="text-xs text-wax-seal hover:underline cursor-pointer"
                      >
                        Clear video
                      </button>
                    )}
                  </div>

                  {videoFile && (
                    <p className="text-xs text-snowman-slate">
                      Selected MP4: <strong>{videoFile.name}</strong> (
                      {formatFileSize(videoFile.size)})
                    </p>
                  )}

                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <label className="flex items-center justify-center rounded-xs border border-dashed border-shahee-rose/50 bg-raised-card px-3 py-2 text-xs font-medium text-espresso-plum hover:bg-soft-blush/40 transition-colors cursor-pointer">
                      <span>{videoFile ? "Replace Video File" : "Upload MP4 Video"}</span>
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime,video/*"
                        className="sr-only"
                        onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
                      />
                    </label>
                    <input
                      type="url"
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      placeholder="Or paste external video URL"
                      aria-label="External video URL"
                      className="w-full rounded-xs border border-hairline-rule bg-raised-card px-3 py-2 text-xs text-espresso-plum placeholder:text-muted-meta/60 focus:outline-none focus:border-wax-seal"
                    />
                  </div>
                </div>

                {/* Audio */}
                <div className="rounded-xs bg-canvas-cotton border border-hairline-rule p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans text-xs font-medium text-espresso-plum">
                      Montage Background Music (Optional)
                    </span>
                    {(audioFile || audioUrl.trim()) && (
                      <button
                        type="button"
                        onClick={() => {
                          setAudioFile(null);
                          setAudioUrl("");
                        }}
                        className="text-xs text-wax-seal hover:underline cursor-pointer"
                      >
                        Clear music
                      </button>
                    )}
                  </div>

                  {audioFile && (
                    <p className="text-xs text-snowman-slate">
                      Selected Audio: <strong>{audioFile.name}</strong> (
                      {formatFileSize(audioFile.size)})
                    </p>
                  )}

                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <label className="flex items-center justify-center rounded-xs border border-dashed border-snowman-slate/45 bg-raised-card px-3 py-2 text-xs font-medium text-espresso-plum hover:bg-debossed-well/60 transition-colors cursor-pointer">
                      <span>{audioFile ? "Replace Audio File" : "Upload Music"}</span>
                      <input
                        type="file"
                        accept="audio/*"
                        className="sr-only"
                        onChange={(e) => setAudioFile(e.target.files?.[0] ?? null)}
                      />
                    </label>
                    <input
                      type="url"
                      value={audioUrl}
                      onChange={(e) => setAudioUrl(e.target.value)}
                      placeholder="Or paste audio URL"
                      aria-label="Background music URL"
                      className="w-full rounded-xs border border-hairline-rule bg-raised-card px-3 py-2 text-xs text-espresso-plum placeholder:text-muted-meta/60 focus:outline-none focus:border-wax-seal"
                    />
                  </div>
                </div>
              </section>

              {/* Photo Montage Manager */}
              <section className="letterpress-card rounded-sm p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-wax-seal">
                      Photo Reel Montage ({montageRows.length})
                    </h3>
                    <p className="font-sans text-xs text-muted-meta mt-0.5">
                      Used for the GSAP Ken Burns slideshow when no video is playing.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="px-3 py-1.5 rounded-xs border border-hairline-rule bg-canvas-cotton hover:bg-debossed-well text-xs font-medium text-espresso-plum transition-colors cursor-pointer">
                      <span>Upload Photos</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="sr-only"
                        onChange={(e) => {
                          handleAddMultiplePhotos(e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={handleAddMontageRow}
                      className="px-3 py-1.5 rounded-xs border border-wax-seal/40 bg-soft-blush hover:bg-dusty-blush/50 text-xs font-medium text-wax-seal transition-colors cursor-pointer"
                    >
                      + Add Slot
                    </button>
                  </div>
                </div>

                {montageRows.length === 0 ? (
                  <div className="rounded-xs bg-debossed-well/65 border border-hairline-rule p-5 text-center">
                    <p className="font-serif italic text-base text-espresso-plum">
                      No montage photos added yet.
                    </p>
                    <p className="font-sans text-xs text-muted-meta mt-1">
                      Upload multiple photos or add a photo URL slot with a caption.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {montageRows.map((row, idx) => {
                      const thumbSrc =
                        row.previewObjectUrl ||
                        (row.url.trim() ? row.url.trim() : null);
                      return (
                        <div
                          key={row.id}
                          className="rounded-xs bg-canvas-cotton border border-hairline-rule p-3 space-y-2.5"
                        >
                          <div className="flex items-start gap-3">
                            <div className="w-16 h-16 rounded-xs bg-debossed-well border border-hairline-rule overflow-hidden shrink-0 flex items-center justify-center text-[10px] text-muted-meta">
                              {thumbSrc ? (
                                <img
                                  src={thumbSrc}
                                  alt={row.caption || `Montage ${idx + 1}`}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span>#{idx + 1}</span>
                              )}
                            </div>

                            <div className="flex-1 min-w-0 space-y-2">
                              <input
                                type="text"
                                value={row.caption}
                                onChange={(e) =>
                                  handleMontageFieldChange(
                                    row.id,
                                    "caption",
                                    e.target.value
                                  )
                                }
                                placeholder={`Caption for photo #${idx + 1} (Cormorant italic)`}
                                className="w-full rounded-xs border border-hairline-rule bg-raised-card px-2.5 py-1.5 text-xs text-espresso-plum placeholder:text-muted-meta/60 focus:outline-none focus:border-wax-seal"
                              />

                              <div className="grid sm:grid-cols-2 gap-2">
                                <label className="flex items-center justify-center rounded-xs border border-dashed border-hairline-rule bg-raised-card px-2.5 py-1.5 text-[11px] font-medium text-espresso-plum hover:bg-debossed-well/50 cursor-pointer truncate">
                                  <span className="truncate">
                                    {row.file ? row.file.name : "Choose Image File"}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="sr-only"
                                    onChange={(e) =>
                                      handleMontageFileChange(
                                        row.id,
                                        e.target.files?.[0] ?? null
                                      )
                                    }
                                  />
                                </label>
                                <input
                                  type="url"
                                  value={row.url}
                                  onChange={(e) =>
                                    handleMontageFieldChange(
                                      row.id,
                                      "url",
                                      e.target.value
                                    )
                                  }
                                  placeholder="Or paste photo URL"
                                  className="w-full rounded-xs border border-hairline-rule bg-raised-card px-2.5 py-1.5 text-[11px] text-espresso-plum placeholder:text-muted-meta/60 focus:outline-none focus:border-wax-seal"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-1 border-t border-hairline-rule/70">
                            <span className="text-[11px] text-muted-meta">
                              Slide {idx + 1}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveMontageRow(idx, -1)}
                                className="px-2 py-0.5 rounded-xs border border-hairline-rule bg-raised-card hover:bg-debossed-well disabled:opacity-40 text-[11px] cursor-pointer disabled:cursor-default"
                              >
                                Up
                              </button>
                              <button
                                type="button"
                                disabled={idx === montageRows.length - 1}
                                onClick={() => handleMoveMontageRow(idx, 1)}
                                className="px-2 py-0.5 rounded-xs border border-hairline-rule bg-raised-card hover:bg-debossed-well disabled:opacity-40 text-[11px] cursor-pointer disabled:cursor-default"
                              >
                                Down
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveMontageRow(row.id)}
                                className="px-2 py-0.5 rounded-xs border border-[#E8B8BC] bg-[#FCE8E8] hover:bg-[#F7D4D6] text-[#8E2A33] text-[11px] cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
              </fieldset>

              {tributeFeedback && (
                <p
                  role="status"
                  className={`text-xs px-3 py-2 rounded-xs border ${
                    tributeFeedback.type === "success"
                      ? "bg-soft-blush text-wax-seal border-dusty-blush"
                      : "bg-[#FCE8E8] text-[#8E2A33] border-[#E8B8BC]"
                  }`}
                >
                  {tributeFeedback.text}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={tributeSaving || isReelRedacted}
                  className="px-5 py-2.5 rounded-sm bg-wax-seal hover:bg-[#8E3A47] disabled:opacity-50 text-[#F9F4F1] text-xs font-medium uppercase tracking-[0.14em] shadow-[var(--shadow-wax-seal)] transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {tributeSaving
                    ? "Uploading & Saving..."
                    : "Save Birthday Reel"}
                </button>
              </div>
            </form>
          )}

          {/* ================= TAB 3: SYNC & PREVIEW ================= */}
          {activeTab === "sync" && (
            <div className="space-y-5">
              {/* Sync Status */}
              <section className="letterpress-card rounded-sm p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-wax-seal">
                      Real-Time Sync Status
                    </h3>
                    <p className="font-serif text-xl italic text-espresso-plum mt-0.5">
                      {isConvexConnected
                        ? "Connected to Live Convex Backend"
                        : "Running in Local Preview Mode"}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium border ${
                      isConvexConnected
                        ? "bg-soft-blush text-wax-seal border-dusty-blush"
                        : "bg-debossed-well text-snowman-slate border-hairline-rule"
                    }`}
                  >
                    {isConvexConnected ? "Live Sync" : "Local Storage"}
                  </span>
                </div>

                <p className="font-sans text-xs leading-relaxed text-muted-meta">
                  {isConvexConnected
                    ? "Edits to daily letters, cross-offs, and the Dec 29 Birthday Reel sync in real time between Shaurya and Shahee."
                    : "VITE_CONVEX_URL is not active yet, so edits and cross-offs are saved in this browser for local testing."}
                </p>

                <div className="grid grid-cols-3 gap-2.5 pt-2">
                  <div className="rounded-xs bg-canvas-cotton border border-hairline-rule p-3 text-center">
                    <div className="font-serif text-2xl font-medium text-snowman-slate">
                      {state.crossedByShauryaCount}
                    </div>
                    <div className="font-sans text-[10px] uppercase tracking-[0.12em] text-muted-meta mt-0.5">
                      Snowman Crossed
                    </div>
                  </div>
                  <div className="rounded-xs bg-canvas-cotton border border-hairline-rule p-3 text-center">
                    <div className="font-serif text-2xl font-medium text-shahee-rose">
                      {state.crossedByShaheeCount}
                    </div>
                    <div className="font-sans text-[10px] uppercase tracking-[0.12em] text-muted-meta mt-0.5">
                      Shahee Crossed
                    </div>
                  </div>
                  <div className="rounded-xs bg-canvas-cotton border border-hairline-rule p-3 text-center">
                    <div className="font-serif text-2xl font-medium text-wax-seal">
                      {state.bothCrossedCount}
                    </div>
                    <div className="font-sans text-[10px] uppercase tracking-[0.12em] text-muted-meta mt-0.5">
                      Shared Days
                    </div>
                  </div>
                </div>
              </section>

              {/* Preview Mode Toggle */}
              <section className="letterpress-card rounded-sm p-4 sm:p-5 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-wax-seal">
                      Shaurya Preview Mode
                    </h3>
                    <p className="font-sans text-xs leading-relaxed text-muted-meta mt-1">
                      Inspect locked future dates (including Dec 29 Birthday Reel)
                      in your own view without ever unlocking them early for Shahee.
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={state.previewMode}
                    onClick={onTogglePreviewMode}
                    className={`shrink-0 px-4 py-2 rounded-sm text-xs font-medium uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                      state.previewMode
                        ? "bg-wax-seal text-[#F9F4F1] border-wax-seal shadow-[var(--shadow-wax-seal)]"
                        : "bg-canvas-cotton text-espresso-plum border-hairline-rule hover:bg-debossed-well"
                    }`}
                  >
                    {state.previewMode ? "Preview: ON" : "Preview: OFF"}
                  </button>
                </div>
              </section>

              {/* Env Var Quick Reference */}
              <section className="letterpress-card rounded-sm p-4 sm:p-5 space-y-3">
                <h3 className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-wax-seal">
                  Vercel + Convex Environment Reference
                </h3>
                <p className="font-sans text-xs text-muted-meta leading-relaxed">
                  Set these environment variables in your Convex deployment so
                  passkeys and midnight December date locks behave accurately:
                </p>

                <dl className="space-y-2 rounded-xs bg-debossed-well/75 border border-hairline-rule p-3.5 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 pb-2 border-b border-hairline-rule/70">
                    <dt className="font-mono font-semibold text-espresso-plum">
                      SHAURYA_PIN
                    </dt>
                    <dd className="text-muted-meta">
                      Shaurya’s private Snowman passkey (unlocks Desk &amp; Preview)
                    </dd>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 pb-2 border-b border-hairline-rule/70">
                    <dt className="font-mono font-semibold text-espresso-plum">
                      SHAHEE_PIN
                    </dt>
                    <dd className="text-muted-meta">
                      Shahee’s personal passkey (crossed-off &amp; letter reader)
                    </dd>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                    <dt className="font-mono font-semibold text-espresso-plum">
                      CALENDAR_TIMEZONE
                    </dt>
                    <dd className="text-muted-meta">
                      IANA timezone for Dec 1–29 unlocks (e.g.{" "}
                      <code className="font-mono text-espresso-plum">
                        Asia/Kolkata
                      </code>
                      )
                    </dd>
                  </div>
                </dl>
              </section>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

export default SnowmanDeskDrawer;
