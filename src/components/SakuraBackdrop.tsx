import { useEffect, useRef, useState } from "react";
import { getWindGust } from "../lib/wind";

export interface SakuraBackdropProps {
  enabled: boolean;
  paused?: boolean;
}

interface BlossomClusterSpec {
  x: number;
  y: number;
  scale: number;
  rotate: number;
  tone: "soft" | "dusty" | "rose";
}

function SakuraBlossomCluster({
  x,
  y,
  scale,
  rotate,
  tone,
}: BlossomClusterSpec) {
  const outerFill =
    tone === "rose"
      ? "#E8C7C8"
      : tone === "dusty"
        ? "#FCEFF2"
        : "#FCEFF2";
  const outerOpacity = tone === "rose" ? 0.72 : tone === "dusty" ? 0.82 : 0.88;
  const innerFill =
    tone === "rose"
      ? "#B96B73"
      : tone === "dusty"
        ? "#E8C7C8"
        : "#E8C7C8";
  const innerOpacity = tone === "rose" ? 0.42 : tone === "dusty" ? 0.56 : 0.44;

  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}>
      {/* Soft watercolor wash halo */}
      <circle cx="0" cy="0" r="16" fill="#FCEFF2" fillOpacity="0.45" />
      <circle cx="3" cy="-2" r="11" fill="#E8C7C8" fillOpacity="0.28" />

      {/* Five notched sakura petals */}
      {[0, 72, 144, 216, 288].map((angle) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <path
            d="M0,-2 C4.5,-6 7.5,-13 2.8,-16.5 L0,-14.4 L-2.8,-16.5 C-7.5,-13 -4.5,-6 0,-2 Z"
            fill={outerFill}
            fillOpacity={outerOpacity}
          />
          <path
            d="M0,-2 C2.8,-5.2 4.2,-9.8 1.5,-12.2 L0,-10.8 L-1.5,-12.2 C-4.2,-9.8 -2.8,-5.2 0,-2 Z"
            fill={innerFill}
            fillOpacity={innerOpacity}
          />
        </g>
      ))}

      {/* Delicate rose heart & stamens */}
      <circle cx="0" cy="0" r="2.6" fill="#B96B73" fillOpacity="0.52" />
      <circle cx="-1.8" cy="-2.2" r="0.7" fill="#7D323E" fillOpacity="0.34" />
      <circle cx="2.1" cy="-1.7" r="0.7" fill="#7D323E" fillOpacity="0.34" />
      <circle cx="0.2" cy="2.4" r="0.7" fill="#7D323E" fillOpacity="0.34" />
    </g>
  );
}

const LEFT_MAIN_CLUSTERS: BlossomClusterSpec[] = [
  { x: 56, y: 42, scale: 1.05, rotate: -14, tone: "soft" },
  { x: 84, y: 28, scale: 0.85, rotate: 18, tone: "dusty" },
  { x: 118, y: 66, scale: 1.12, rotate: 8, tone: "rose" },
  { x: 148, y: 52, scale: 0.78, rotate: -26, tone: "soft" },
  { x: 162, y: 94, scale: 0.94, rotate: 24, tone: "dusty" },
  { x: 96, y: 108, scale: 0.82, rotate: -32, tone: "soft" },
  { x: 42, y: 96, scale: 0.9, rotate: 12, tone: "dusty" },
];

const LEFT_TIP_CLUSTERS: BlossomClusterSpec[] = [
  { x: 212, y: 78, scale: 0.96, rotate: -10, tone: "soft" },
  { x: 244, y: 68, scale: 0.76, rotate: 22, tone: "rose" },
  { x: 266, y: 102, scale: 0.88, rotate: -18, tone: "dusty" },
  { x: 298, y: 88, scale: 0.68, rotate: 15, tone: "soft" },
  { x: 196, y: 122, scale: 0.72, rotate: 30, tone: "rose" },
];

const RIGHT_MAIN_CLUSTERS: BlossomClusterSpec[] = [
  { x: 326, y: 38, scale: 1.02, rotate: 16, tone: "soft" },
  { x: 294, y: 54, scale: 0.86, rotate: -12, tone: "dusty" },
  { x: 262, y: 34, scale: 0.76, rotate: 28, tone: "rose" },
  { x: 246, y: 82, scale: 1.08, rotate: -22, tone: "soft" },
  { x: 298, y: 98, scale: 0.82, rotate: 14, tone: "rose" },
  { x: 346, y: 86, scale: 0.92, rotate: -18, tone: "dusty" },
];

const RIGHT_TIP_CLUSTERS: BlossomClusterSpec[] = [
  { x: 192, y: 66, scale: 0.94, rotate: 14, tone: "dusty" },
  { x: 162, y: 58, scale: 0.74, rotate: -24, tone: "soft" },
  { x: 144, y: 92, scale: 0.86, rotate: 10, tone: "rose" },
  { x: 114, y: 80, scale: 0.66, rotate: -16, tone: "soft" },
  { x: 204, y: 112, scale: 0.7, rotate: -28, tone: "soft" },
];

export function SakuraBackdrop({
  enabled,
  paused = false,
}: SakuraBackdropProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const leftBoughRef = useRef<SVGGElement | null>(null);
  const leftTipRef = useRef<SVGGElement | null>(null);
  const rightBoughRef = useRef<SVGGElement | null>(null);
  const rightTipRef = useRef<SVGGElement | null>(null);

  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return false;
    }
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches);
    };
    setReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const showVideoCanopy = enabled && !reducedMotion;

  // Sync canopy video playback rate and pause/play state with cinema & tab visibility
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !showVideoCanopy) return;

    const applyPlaybackRate = () => {
      video.defaultPlaybackRate = 0.72;
      video.playbackRate = 0.72;
    };

    const syncPlayback = () => {
      applyPlaybackRate();
      if (paused || document.hidden) {
        video.pause();
      } else {
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {
            // Ignore autoplay restrictions before user gesture
          });
        }
      }
    };

    syncPlayback();
    video.addEventListener("loadedmetadata", applyPlaybackRate);
    document.addEventListener("visibilitychange", syncPlayback);

    return () => {
      video.removeEventListener("loadedmetadata", applyPlaybackRate);
      document.removeEventListener("visibilitychange", syncPlayback);
      video.pause();
    };
  }, [showVideoCanopy, paused]);

  // Synchronized gentle wind sway on overhanging sakura boughs
  useEffect(() => {
    const resetTransforms = () => {
      leftBoughRef.current?.removeAttribute("transform");
      leftTipRef.current?.removeAttribute("transform");
      rightBoughRef.current?.removeAttribute("transform");
      rightTipRef.current?.removeAttribute("transform");
    };

    if (!enabled || reducedMotion) {
      resetTransforms();
      return;
    }

    if (paused) {
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const applySway = (tSeconds: number) => {
      const { gust } = getWindGust(tSeconds);
      const breath = Math.max(0, Math.sin(tSeconds * 0.55));
      // 0 to ~2.2deg gentle breeze bend (base + nested tip flex)
      const leftBaseAngle = -(gust * 1.45 + breath * 0.16);
      const leftTipAngle = -(gust * 0.72 + 0.12 * Math.sin(tSeconds * 0.9 + 0.7));

      leftBoughRef.current?.setAttribute(
        "transform",
        `rotate(${leftBaseAngle.toFixed(3)} 0 0)`
      );
      leftTipRef.current?.setAttribute(
        "transform",
        `rotate(${leftTipAngle.toFixed(3)} 184 78)`
      );

      const rightBaseAngle = -(gust * 1.35 + 0.14 * Math.max(0, Math.sin(tSeconds * 0.48 + 1.1)));
      const rightTipAngle = -(gust * 0.68 + 0.12 * Math.sin(tSeconds * 0.85 + 2.0));

      rightBoughRef.current?.setAttribute(
        "transform",
        `rotate(${rightBaseAngle.toFixed(3)} 380 0)`
      );
      rightTipRef.current?.setAttribute(
        "transform",
        `rotate(${rightTipAngle.toFixed(3)} 202 72)`
      );
    };

    const tick = (now: number) => {
      if (paused || document.hidden) {
        rafId = 0;
        return;
      }
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;
      applySway(elapsed);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (paused || document.hidden || rafId !== 0) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    if (!document.hidden) {
      startLoop();
    }

    return () => {
      stopLoop();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [enabled, paused, reducedMotion]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
    >
      {/* Seamless Sunlit Sakura Video Canopy + Cotton-Paper Radial Veil */}
      {showVideoCanopy && (
        <>
          <video
            ref={videoRef}
            src="/sakura-canopy.mp4"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-hidden="true"
            className="w-full h-full object-cover object-[50%_18%] opacity-[0.22] saturate-[0.78] sepia-[0.10] brightness-[1.06] blur-[1px]"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 76% 70% at 50% 48%, rgba(249,244,241,0.88) 0%, rgba(249,244,241,0.58) 58%, rgba(249,244,241,0.22) 100%)",
            }}
          />
        </>
      )}

      {/* Upper-Left Overhanging Painterly Sakura Bough */}
      <svg
        viewBox="0 0 380 210"
        fill="none"
        className="absolute top-0 left-0 w-[230px] sm:w-[340px] lg:w-[430px] h-auto opacity-45 sm:opacity-80"
      >
        <g ref={leftBoughRef}>
          {/* Tapered primary branch */}
          <path
            d="M-12,-8 C24,14 68,38 118,62 C154,78 184,84 214,82 C182,76 150,66 116,48 C72,26 32,4 -4,-16 Z"
            fill="#4A373C"
            fillOpacity={0.17}
          />
          {/* Secondary drooping twig */}
          <path
            d="M52,32 C72,56 88,88 106,118 C100,96 86,66 64,38 Z"
            fill="#4A373C"
            fillOpacity={0.17}
          />
          <path
            d="M118,56 C138,44 152,42 172,44"
            stroke="#4A373C"
            strokeOpacity={0.17}
            strokeWidth="1.6"
            strokeLinecap="round"
          />

          {/* Main bough blossoms & rose buds */}
          {LEFT_MAIN_CLUSTERS.map((cluster, idx) => (
            <SakuraBlossomCluster key={`lm-${idx}`} {...cluster} />
          ))}
          <ellipse cx="74" cy="76" rx="4" ry="2.2" transform="rotate(35 74 76)" fill="#B96B73" fillOpacity="0.45" />
          <ellipse cx="142" cy="86" rx="4.4" ry="2.4" transform="rotate(-18 142 86)" fill="#E8C7C8" fillOpacity="0.65" />

          {/* Flexible outer branchlet */}
          <g ref={leftTipRef}>
            <path
              d="M182,78 C218,86 262,84 316,90"
              stroke="#4A373C"
              strokeOpacity={0.17}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M224,82 C244,96 262,104 282,108"
              stroke="#4A373C"
              strokeOpacity={0.17}
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            {LEFT_TIP_CLUSTERS.map((cluster, idx) => (
              <SakuraBlossomCluster key={`lt-${idx}`} {...cluster} />
            ))}
            <ellipse cx="322" cy="91" rx="3.8" ry="2" transform="rotate(10 322 91)" fill="#B96B73" fillOpacity="0.4" />
          </g>
        </g>
      </svg>

      {/* Upper-Right Asymmetric Overhanging Painterly Sakura Bough */}
      <svg
        viewBox="0 0 380 210"
        fill="none"
        className="absolute top-0 right-0 w-[215px] sm:w-[320px] lg:w-[405px] h-auto opacity-45 sm:opacity-80"
      >
        <g ref={rightBoughRef}>
          {/* Tapered primary branch from upper-right margin */}
          <path
            d="M392,-6 C352,18 308,42 256,64 C226,76 202,78 178,74 C206,68 232,60 264,46 C312,24 352,2 384,-16 Z"
            fill="#4A373C"
            fillOpacity={0.17}
          />
          {/* Asymmetric lower twig */}
          <path
            d="M318,34 C304,64 294,88 282,112 C292,86 300,60 308,38 Z"
            fill="#4A373C"
            fillOpacity={0.17}
          />
          <path
            d="M268,50 C252,36 236,30 218,32"
            stroke="#4A373C"
            strokeOpacity={0.17}
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {RIGHT_MAIN_CLUSTERS.map((cluster, idx) => (
            <SakuraBlossomCluster key={`rm-${idx}`} {...cluster} />
          ))}
          <ellipse cx="316" cy="74" rx="4.2" ry="2.2" transform="rotate(-32 316 74)" fill="#B96B73" fillOpacity="0.45" />
          <ellipse cx="228" cy="48" rx="3.8" ry="2.1" transform="rotate(24 228 48)" fill="#E8C7C8" fillOpacity="0.65" />

          {/* Flexible outer branchlet */}
          <g ref={rightTipRef}>
            <path
              d="M204,72 C172,76 138,76 102,84"
              stroke="#4A373C"
              strokeOpacity={0.17}
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <path
              d="M174,74 C156,90 142,98 126,104"
              stroke="#4A373C"
              strokeOpacity={0.17}
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            {RIGHT_TIP_CLUSTERS.map((cluster, idx) => (
              <SakuraBlossomCluster key={`rt-${idx}`} {...cluster} />
            ))}
            <ellipse cx="96" cy="86" rx="3.8" ry="2" transform="rotate(-14 96 86)" fill="#B96B73" fillOpacity="0.4" />
          </g>
        </g>
      </svg>
    </div>
  );
}
