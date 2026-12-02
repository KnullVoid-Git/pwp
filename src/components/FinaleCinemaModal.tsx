import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { CalendarDayView, TributeManifestView } from "../types/calendar";

gsap.registerPlugin(useGSAP);

export interface FinaleCinemaModalProps {
  isOpen: boolean;
  tribute: TributeManifestView | null;
  day29: CalendarDayView | null;
  onClose: () => void;
  onOpenDesk?: () => void;
  isShaurya: boolean;
  onCinemaPlayStateChange?: (isPlaying: boolean) => void;
}

type CinemaTab = "video" | "montage";

interface KenBurnsPreset {
  fromScale: number;
  toScale: number;
  fromX: number;
  toX: number;
  fromY: number;
  toY: number;
}

const KEN_BURNS_PRESETS: KenBurnsPreset[] = [
  { fromScale: 1.0, toScale: 1.09, fromX: 0, toX: -14, fromY: 0, toY: -8 },
  { fromScale: 1.08, toScale: 1.0, fromX: 12, toX: -6, fromY: -8, toY: 8 },
  { fromScale: 1.01, toScale: 1.1, fromX: -12, toX: 10, fromY: 8, toY: -6 },
  { fromScale: 1.09, toScale: 1.01, fromX: -8, toX: 12, fromY: -10, toY: 6 },
];

const SLIDE_DURATION_MS = 6400;
const SIGN_OFF_TEXT = "Your Snowman Lovess youu!!";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function stripTrailingSignOff(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  if (trimmed.endsWith(SIGN_OFF_TEXT)) {
    return trimmed.slice(0, trimmed.length - SIGN_OFF_TEXT.length).trimEnd();
  }
  return trimmed;
}

export function FinaleCinemaModal({
  isOpen,
  tribute,
  day29,
  onClose,
  onOpenDesk,
  isShaurya,
  onCinemaPlayStateChange,
}: FinaleCinemaModalProps) {
  const modalRootRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const folioRef = useRef<HTMLDivElement>(null);
  const curtainLeftRef = useRef<HTMLDivElement>(null);
  const curtainRightRef = useRef<HTMLDivElement>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const activeSlideImgRef = useRef<HTMLImageElement>(null);
  const prevSlideImgRef = useRef<HTMLImageElement>(null);
  const captionRef = useRef<HTMLParagraphElement>(null);

  const validPhotos = useMemo(
    () =>
      (tribute?.photos ?? []).filter(
        (photo): photo is { url: string; caption: string } =>
          typeof photo.url === "string" && photo.url.trim().length > 0
      ),
    [tribute?.photos]
  );

  const hasVideo = Boolean(tribute?.videoUrl && tribute.videoUrl.trim().length > 0);
  const hasPhotos = validPhotos.length > 0;
  const hasMedia = hasVideo || hasPhotos;

  const [activeTab, setActiveTab] = useState<CinemaTab>(() =>
    hasVideo ? "video" : "montage"
  );
  const [slideIndex, setSlideIndex] = useState(0);
  const [prevSlideIndex, setPrevSlideIndex] = useState<number | null>(null);
  const [isMontagePlaying, setIsMontagePlaying] = useState(true);
  const [isAudioMuted, setIsAudioMuted] = useState(false);

  // Keep activeTab aligned when tribute media changes or modal opens
  useEffect(() => {
    if (!isOpen) return;
    if (hasVideo) {
      setActiveTab("video");
    } else if (hasPhotos) {
      setActiveTab("montage");
    }
    setSlideIndex(0);
    setPrevSlideIndex(null);
    setIsMontagePlaying(true);
  }, [isOpen, hasVideo, hasPhotos]);

  // Clamp slide index if photos shrink
  useEffect(() => {
    if (validPhotos.length === 0) {
      setSlideIndex(0);
      setPrevSlideIndex(null);
      return;
    }
    if (slideIndex >= validPhotos.length) {
      setSlideIndex(0);
      setPrevSlideIndex(null);
    }
  }, [validPhotos.length, slideIndex]);

  // Lock body scroll and listen for Escape while open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      onCinemaPlayStateChange?.(false);
    };
  }, [isOpen, onClose, onCinemaPlayStateChange]);

  // Pause media and notify parent when modal closes or tab switches away
  useEffect(() => {
    if (!isOpen || activeTab !== "video") {
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
      if (!isOpen) {
        onCinemaPlayStateChange?.(false);
      }
    }
  }, [isOpen, activeTab, onCinemaPlayStateChange]);

  // Sync optional background audio with Photo Montage playback
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.muted = isAudioMuted;

    const shouldPlayAudio =
      isOpen &&
      hasPhotos &&
      activeTab === "montage" &&
      isMontagePlaying &&
      Boolean(tribute?.audioUrl);

    if (shouldPlayAudio) {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          // Browser autoplay policy blocked unmuted play; user can toggle audio button.
        });
      }
    } else if (!audio.paused) {
      audio.pause();
    }
  }, [isOpen, hasPhotos, activeTab, isMontagePlaying, isAudioMuted, tribute?.audioUrl]);

  // Auto-advance Ken Burns photo montage
  useEffect(() => {
    if (!isOpen || activeTab !== "montage" || !isMontagePlaying || validPhotos.length <= 1) {
      return;
    }

    const timer = window.setTimeout(() => {
      setPrevSlideIndex(slideIndex);
      setSlideIndex((current) => (current + 1) % validPhotos.length);
    }, SLIDE_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [isOpen, activeTab, isMontagePlaying, slideIndex, validPhotos.length]);

  // GSAP modal entrance & theater curtain reveal
  useGSAP(
    () => {
      if (!isOpen) return;
      const reduced = prefersReducedMotion();

      if (reduced) {
        gsap.set([backdropRef.current, folioRef.current], { opacity: 1, y: 0, scale: 1 });
        if (curtainLeftRef.current && curtainRightRef.current) {
          gsap.set([curtainLeftRef.current, curtainRightRef.current], {
            scaleX: 0,
            opacity: 0,
          });
        }
        return;
      }

      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.fromTo(
        backdropRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.35 }
      ).fromTo(
        folioRef.current,
        { opacity: 0, y: 24, scale: 0.97 },
        { opacity: 1, y: 0, scale: 1, duration: 0.55 },
        "-=0.2"
      );

      if (curtainLeftRef.current && curtainRightRef.current) {
        tl.fromTo(
          curtainLeftRef.current,
          { scaleX: 1, opacity: 1 },
          { scaleX: 0, opacity: 0.2, duration: 0.72, ease: "power2.inOut" },
          "-=0.25"
        ).fromTo(
          curtainRightRef.current,
          { scaleX: 1, opacity: 1 },
          { scaleX: 0, opacity: 0.2, duration: 0.72, ease: "power2.inOut" },
          "<"
        );
      }
    },
    { scope: modalRootRef, dependencies: [isOpen] }
  );

  // GSAP Ken Burns transform-only motion + crossfade for active slide
  useGSAP(
    () => {
      if (!isOpen || activeTab !== "montage" || validPhotos.length === 0) return;

      const activeImg = activeSlideImgRef.current;
      if (!activeImg) return;

      const reduced = prefersReducedMotion();
      const preset = KEN_BURNS_PRESETS[slideIndex % KEN_BURNS_PRESETS.length];

      if (prevSlideImgRef.current) {
        gsap.fromTo(
          prevSlideImgRef.current,
          { opacity: 1 },
          {
            opacity: 0,
            duration: reduced ? 0.15 : 0.85,
            ease: "power2.out",
          }
        );
      }

      if (reduced) {
        gsap.set(activeImg, { opacity: 1, scale: 1, x: 0, y: 0 });
      } else {
        gsap.fromTo(
          activeImg,
          { opacity: 0 },
          { opacity: 1, duration: 0.9, ease: "power2.out" }
        );

        const kbTween = gsap.fromTo(
          activeImg,
          {
            scale: preset.fromScale,
            x: preset.fromX,
            y: preset.fromY,
            force3D: true,
          },
          {
            scale: preset.toScale,
            x: preset.toX,
            y: preset.toY,
            duration: SLIDE_DURATION_MS / 1000 + 0.6,
            ease: "sine.inOut",
            force3D: true,
          }
        );

        if (!isMontagePlaying) {
          kbTween.pause();
        }
      }

      if (captionRef.current && !reduced) {
        gsap.fromTo(
          captionRef.current,
          { opacity: 0, y: 6 },
          { opacity: 1, y: 0, duration: 0.45, ease: "power2.out", delay: 0.15 }
        );
      }
    },
    {
      scope: modalRootRef,
      dependencies: [isOpen, activeTab, slideIndex, validPhotos.length, isMontagePlaying],
    }
  );

  if (!isOpen) return null;

  const handleSelectTab = (tab: CinemaTab) => {
    if (tab === activeTab) return;
    if (activeTab === "video" && videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
      onCinemaPlayStateChange?.(false);
    }
    setActiveTab(tab);
  };

  const handlePrevSlide = () => {
    if (validPhotos.length <= 1) return;
    setPrevSlideIndex(slideIndex);
    setSlideIndex((current) => (current - 1 + validPhotos.length) % validPhotos.length);
  };

  const handleNextSlide = () => {
    if (validPhotos.length <= 1) return;
    setPrevSlideIndex(slideIndex);
    setSlideIndex((current) => (current + 1) % validPhotos.length);
  };

  const handleOpenDeskClick = () => {
    onClose();
    onOpenDesk?.();
  };

  const rawLetterBody =
    (tribute?.finaleMessage && tribute.finaleMessage.trim()) ||
    (day29?.message && day29.message.trim()) ||
    "Every single page from December 1st to tonight has been leading up to celebrating you, Shahee. Happy Birthday to the warmest soul I know.";
  const cleanedLetterBody = stripTrailingSignOff(rawLetterBody);
  const signOffLine = day29?.signOff?.trim() || SIGN_OFF_TEXT;
  const currentSlide = validPhotos[slideIndex];
  const prevSlide =
    prevSlideIndex !== null && prevSlideIndex !== slideIndex
      ? validPhotos[prevSlideIndex]
      : null;

  return (
    <div
      ref={modalRootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="finale-cinema-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      {/* Espresso-plum velvet backdrop */}
      <div
        ref={backdropRef}
        onClick={onClose}
        className="fixed inset-0 bg-[#2B2125]/82 backdrop-blur-[3px]"
        aria-hidden="true"
      />

      {/* Cotton paper keepsake folio mat */}
      <div
        ref={folioRef}
        className="relative z-10 my-auto w-full max-w-4xl rounded-sm bg-[#F9F4F1] paper-grain border border-hairline-rule shadow-[var(--shadow-keepsake-modal)] p-4 sm:p-5 md:p-6 text-espresso-plum"
      >
        {/* Inner stationery border rule */}
        <div
          className="pointer-events-none absolute inset-2.5 sm:inset-3 border border-shahee-rose/22 rounded-xs"
          aria-hidden="true"
        />

        {/* Header Bar */}
        <header className="relative flex items-start justify-between gap-4 pb-3 border-b border-hairline-rule">
          <div className="flex items-center gap-3 min-w-0">
            {/* Wax-seal medallion */}
            <div
              className="shrink-0 w-10 h-10 rounded-full bg-[#7D323E] text-[#F9F4F1] flex items-center justify-center shadow-[var(--shadow-wax-seal)] border border-[#F9F4F1]/25"
              aria-hidden="true"
            >
              <span className="font-serif italic text-base leading-none tracking-tight">
                29
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-sans text-[11px] uppercase tracking-[0.18em] text-[#7D323E] font-semibold">
                  December 29 · Birthday Screening
                </span>
                {tribute && !tribute.isUnlocked && (
                  <span className="inline-flex items-center rounded-full bg-debossed-well px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-snowman-slate border border-hairline-rule">
                    Preview Stage
                  </span>
                )}
              </div>
              <h2
                id="finale-cinema-title"
                className="font-serif text-xl sm:text-2xl font-medium italic text-espresso-plum truncate mt-0.5"
              >
                {tribute?.headline?.trim() || "Twenty-Nine Days of December"}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasVideo && hasPhotos && (
              <div
                className="hidden sm:inline-flex rounded-sm bg-debossed-well p-0.5 border border-hairline-rule"
                role="tablist"
                aria-label="Screening mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "video"}
                  onClick={() => handleSelectTab("video")}
                  className={`px-3 py-1 text-xs font-medium rounded-xs transition-colors cursor-pointer ${
                    activeTab === "video"
                      ? "bg-[#7D323E] text-[#F9F4F1]"
                      : "text-muted-meta hover:text-espresso-plum"
                  }`}
                >
                  Birthday Film
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "montage"}
                  onClick={() => handleSelectTab("montage")}
                  className={`px-3 py-1 text-xs font-medium rounded-xs transition-colors cursor-pointer ${
                    activeTab === "montage"
                      ? "bg-[#7D323E] text-[#F9F4F1]"
                      : "text-muted-meta hover:text-espresso-plum"
                  }`}
                >
                  Photo Reel
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close cinema modal"
              className="w-9 h-9 rounded-full border border-hairline-rule bg-raised-card hover:bg-debossed-well text-espresso-plum flex items-center justify-center transition-colors cursor-pointer"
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
        </header>

        {/* Mobile Video / Photo Reel switcher */}
        {hasVideo && hasPhotos && (
          <div
            className="sm:hidden flex justify-center mt-3"
            role="tablist"
            aria-label="Screening mode"
          >
            <div className="inline-flex rounded-sm bg-debossed-well p-0.5 border border-hairline-rule">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "video"}
                onClick={() => handleSelectTab("video")}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-xs transition-colors cursor-pointer ${
                  activeTab === "video"
                    ? "bg-[#7D323E] text-[#F9F4F1]"
                    : "text-muted-meta hover:text-espresso-plum"
                }`}
              >
                Birthday Film
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "montage"}
                onClick={() => handleSelectTab("montage")}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-xs transition-colors cursor-pointer ${
                  activeTab === "montage"
                    ? "bg-[#7D323E] text-[#F9F4F1]"
                    : "text-muted-meta hover:text-espresso-plum"
                }`}
              >
                Photo Reel
              </button>
            </div>
          </div>
        )}

        {/* Proscenium Stage: Deep Espresso-Plum Theater Mat */}
        <section className="relative mt-3 sm:mt-3.5 rounded-sm bg-[#2B2125] p-2 sm:p-3 border border-[#7D323E]/40 shadow-inner overflow-hidden">
          {/* Uncurtain Velvet Drapes (animate away on open) */}
          <div
            ref={curtainLeftRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 origin-left bg-[#2B2125] border-r border-[#7D323E]/40 z-20"
          />
          <div
            ref={curtainRightRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-1/2 origin-right bg-[#2B2125] border-l border-[#7D323E]/40 z-20"
          />

          {/* STATE 1: Video Ready */}
          {hasVideo && activeTab === "video" && (
            <div className="relative rounded-xs overflow-hidden bg-[#1D1518] border border-[#F9F4F1]/12">
              <video
                ref={videoRef}
                src={tribute?.videoUrl ?? undefined}
                controls
                playsInline
                preload="metadata"
                onPlay={() => onCinemaPlayStateChange?.(true)}
                onPause={() => onCinemaPlayStateChange?.(false)}
                onEnded={() => onCinemaPlayStateChange?.(false)}
                className="w-full max-h-[44vh] aspect-video object-contain bg-[#1D1518]"
              />
            </div>
          )}

          {/* STATE 2: Photo Montage Mode (GSAP Ken Burns) */}
          {hasPhotos && (activeTab === "montage" || !hasVideo) && currentSlide && (
            <div className="relative">
              <div className="relative aspect-video max-h-[40vh] w-full overflow-hidden rounded-xs bg-[#1D1518] border border-[#F9F4F1]/12">
                {prevSlide && (
                  <img
                    ref={prevSlideImgRef}
                    key={`prev-${prevSlideIndex}-${prevSlide.url}`}
                    src={prevSlide.url}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover will-change-transform"
                  />
                )}
                <img
                  ref={activeSlideImgRef}
                  key={`active-${slideIndex}-${currentSlide.url}`}
                  src={currentSlide.url}
                  alt={currentSlide.caption || `Birthday memory ${slideIndex + 1}`}
                  className="absolute inset-0 w-full h-full object-cover will-change-transform"
                />

                {/* Subtle bottom gradient scrim for legible Cormorant caption */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#2B2125]/90 via-[#2B2125]/45 to-transparent"
                />

                {/* Caption overlay */}
                <div className="absolute inset-x-0 bottom-0 px-4 sm:px-6 pb-4 pt-6 flex items-end justify-between gap-4">
                  <p
                    ref={captionRef}
                    className="font-serif italic text-lg sm:text-xl text-[#F9F4F1] drop-shadow-sm leading-snug"
                  >
                    {currentSlide.caption || `Memory ${slideIndex + 1}`}
                  </p>
                  <span className="shrink-0 font-sans text-[11px] uppercase tracking-[0.16em] text-[#E8C7C8]">
                    {slideIndex + 1} / {validPhotos.length}
                  </span>
                </div>
              </div>

              {/* Montage Transport Controls */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1 text-[#F9F4F1]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrevSlide}
                    disabled={validPhotos.length <= 1}
                    className="px-3 py-1.5 rounded-xs border border-[#F9F4F1]/20 bg-[#F9F4F1]/8 hover:bg-[#F9F4F1]/15 disabled:opacity-40 text-xs font-medium tracking-wide transition-colors cursor-pointer disabled:cursor-default"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMontagePlaying((prev) => !prev)}
                    className="px-3.5 py-1.5 rounded-xs bg-[#7D323E] hover:bg-[#8E3A47] text-[#F9F4F1] text-xs font-medium tracking-wide transition-colors cursor-pointer shadow-sm"
                  >
                    {isMontagePlaying ? "Pause Reel" : "Play Reel"}
                  </button>
                  <button
                    type="button"
                    onClick={handleNextSlide}
                    disabled={validPhotos.length <= 1}
                    className="px-3 py-1.5 rounded-xs border border-[#F9F4F1]/20 bg-[#F9F4F1]/8 hover:bg-[#F9F4F1]/15 disabled:opacity-40 text-xs font-medium tracking-wide transition-colors cursor-pointer disabled:cursor-default"
                  >
                    Next
                  </button>
                </div>

                {/* Slide indicator dots + optional soundtrack toggle */}
                <div className="flex items-center gap-3">
                  {validPhotos.length > 1 && (
                    <div className="flex items-center gap-1.5" aria-label="Slide selector">
                      {validPhotos.map((photo, idx) => (
                        <button
                          key={`${photo.url}-${idx}`}
                          type="button"
                          aria-label={`View memory ${idx + 1}`}
                          onClick={() => {
                            if (idx === slideIndex) return;
                            setPrevSlideIndex(slideIndex);
                            setSlideIndex(idx);
                          }}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            idx === slideIndex
                              ? "w-5 bg-[#E8C7C8]"
                              : "w-1.5 bg-[#F9F4F1]/30 hover:bg-[#F9F4F1]/55"
                          }`}
                        />
                      ))}
                    </div>
                  )}

                  {tribute?.audioUrl && (
                    <button
                      type="button"
                      onClick={() => setIsAudioMuted((prev) => !prev)}
                      className="px-2.5 py-1 rounded-xs border border-[#F9F4F1]/20 bg-[#F9F4F1]/8 hover:bg-[#F9F4F1]/15 text-[11px] tracking-wider uppercase text-[#E8C7C8] transition-colors cursor-pointer"
                    >
                      {isAudioMuted ? "Music Muted" : "Music On"}
                    </button>
                  )}
                </div>
              </div>

              {tribute?.audioUrl && (
                <audio
                  ref={audioRef}
                  src={tribute.audioUrl}
                  loop
                  preload="metadata"
                  className="hidden"
                />
              )}
            </div>
          )}

          {/* STATE 3: Pre-Dec 29 / Waiting for Movie State */}
          {!hasMedia && (
            <div className="relative py-7 sm:py-9 px-5 sm:px-8 text-center bg-gradient-to-b from-[#2B2125] to-[#231A1D] rounded-xs border border-[#F9F4F1]/12">
              <div
                className="mx-auto mb-3 w-11 h-11 rounded-full border border-[#E8C7C8]/35 bg-[#7D323E]/85 flex items-center justify-center text-[#F9F4F1] shadow-[var(--shadow-wax-seal)]"
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M10 9l5 3-5 3V9z" fill="currentColor" />
                </svg>
              </div>

              <p className="font-sans text-[11px] uppercase tracking-[0.22em] text-[#E8C7C8] mb-1.5">
                Heirloom Keepsake Theater
              </p>
              <h3 className="font-serif italic text-2xl sm:text-[1.7rem] text-[#F9F4F1] max-w-xl mx-auto leading-snug">
                Our Birthday Movie Stage is Ready — Coming December 29
              </h3>
              <p className="font-sans text-sm text-[#E8C7C8]/80 max-w-md mx-auto mt-2 leading-relaxed">
                When December 29 arrives, your birthday film and photo montage will uncurtain right inside this keepsake proscenium.
              </p>

              {isShaurya && onOpenDesk && (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={handleOpenDeskClick}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-sm bg-[#7D323E] hover:bg-[#8E3A47] text-[#F9F4F1] text-xs font-medium uppercase tracking-[0.14em] shadow-[var(--shadow-wax-seal)] border border-[#F9F4F1]/20 transition-colors cursor-pointer"
                  >
                    Upload Movie in Snowman Desk
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Dec 29 Editorial Birthday Letter */}
        <article className="relative mt-3.5 rounded-sm bg-raised-card border border-hairline-rule p-4 sm:p-5 shadow-[var(--shadow-letterpress)]">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b border-hairline-rule">
            <span className="font-sans text-[11px] uppercase tracking-[0.16em] text-muted-meta">
              {day29?.title?.trim() || "December 29 · The Birthday Letter"}
            </span>
            <span className="font-sans text-[11px] text-snowman-slate tracking-wide">
              From Snowman to Shahee
            </span>
          </div>

          <p className="font-serif text-base sm:text-[17px] leading-relaxed text-espresso-plum whitespace-pre-line">
            {cleanedLetterBody}
          </p>

          <p className="font-script text-xl sm:text-2xl text-shahee-rose mt-2.5 text-right">
            {signOffLine}
          </p>
        </article>
      </div>
    </div>
  );
}

export default FinaleCinemaModal;
