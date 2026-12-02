import { useEffect, useRef, useState } from "react";
import { getWindGust } from "../lib/wind";

export interface AmbientCanvasProps {
  enabled: boolean;
  paused?: boolean;
}

type MotePlane = "far" | "mid" | "hero" | "frost";

interface Mote {
  plane: MotePlane;
  spriteIndex: number;
  x: number;
  y: number;
  vx: number;
  size: number;
  depth: number;
  fallSpeed: number;
  liftCoeff: number;
  flutterAmp: number;
  flutterFreq: number;
  phase: number;
  alpha: number;
  rotation: number;
  rotationSpeed: number;
  tiltPhase: number;
  tiltSpeed: number;
}

interface SpriteSet {
  farPetal: HTMLCanvasElement;
  petals: HTMLCanvasElement[];
  frostWhite: HTMLCanvasElement;
  frostRule: HTMLCanvasElement;
}

const SPRITE_CANVAS_SIZE = 64;
const SPRITE_PETAL_RADIUS = 22;
const WRAP_MARGIN = 24;

interface PetalVariantSpec {
  widthRatio: number;
  notchDepth: number;
  skewX: number;
  tipColor: string;
  midColor: string;
  baseColor: string;
  soft: boolean;
}

const PETAL_VARIANTS: PetalVariantSpec[] = [
  // Far-plane soft-edge variant (index 0 in farPetal)
  {
    widthRatio: 0.76,
    notchDepth: 0.56,
    skewX: 0.03,
    tipColor: "#FCEFF2",
    midColor: "#F2D9DD",
    baseColor: "#E8C7C8",
    soft: true,
  },
  // Sharp notched somei-yoshino variants (indices 0..3 in petals)
  {
    widthRatio: 0.74,
    notchDepth: 0.54,
    skewX: 0.04,
    tipColor: "#FCEFF2",
    midColor: "#F5DFE3",
    baseColor: "#D89EA5",
    soft: false,
  },
  {
    widthRatio: 0.80,
    notchDepth: 0.60,
    skewX: -0.05,
    tipColor: "#FCEFF2",
    midColor: "#E8C7C8",
    baseColor: "#B96B73",
    soft: false,
  },
  {
    widthRatio: 0.70,
    notchDepth: 0.52,
    skewX: 0.02,
    tipColor: "#FFFFFF",
    midColor: "#FCEFF2",
    baseColor: "#E8C7C8",
    soft: false,
  },
  {
    widthRatio: 0.78,
    notchDepth: 0.58,
    skewX: -0.03,
    tipColor: "#FCEFF2",
    midColor: "#ECD0D3",
    baseColor: "#C57C84",
    soft: false,
  },
];

function createNotchedPetalSprite(spec: PetalVariantSpec): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = SPRITE_CANVAS_SIZE;
  canvas.height = SPRITE_CANVAS_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const cx = SPRITE_CANVAS_SIZE / 2;
  const cy = SPRITE_CANVAS_SIZE / 2;
  const r = SPRITE_PETAL_RADIUS;
  const w = r * spec.widthRatio;
  const notchY = -r * spec.notchDepth;
  const skew = r * spec.skewX;

  const tracePetal = () => {
    ctx.beginPath();
    // Base claw
    ctx.moveTo(0, r);
    // Right belly swelling up to right apical lobe
    ctx.bezierCurveTo(
      w * 0.92 + skew,
      r * 0.42,
      w * 1.06 + skew,
      -r * 0.48,
      w * 0.52 + skew * 0.5,
      -r * 0.94
    );
    // Right lobe curving down into the apical V-cleft
    ctx.bezierCurveTo(
      w * 0.28,
      -r * 1.02,
      w * 0.12,
      -r * 0.72,
      0,
      notchY
    );
    // Apical V-cleft rising into left lobe
    ctx.bezierCurveTo(
      -w * 0.12,
      -r * 0.72,
      -w * 0.28,
      -r * 1.02,
      -w * 0.52 + skew * 0.5,
      -r * 0.94
    );
    // Left belly tapering back to base claw
    ctx.bezierCurveTo(
      -w * 1.06 + skew,
      -r * 0.48,
      -w * 0.92 + skew,
      r * 0.42,
      0,
      r
    );
    ctx.closePath();
  };

  ctx.save();
  ctx.translate(cx, cy);

  if (spec.soft) {
    if (typeof (ctx as { filter?: unknown }).filter === "string") {
      ctx.filter = "blur(1.4px)";
    } else {
      // Soft fallback halo when CanvasRenderingContext2D.filter is unavailable
      ctx.save();
      ctx.scale(1.12, 1.12);
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = spec.midColor;
      tracePetal();
      ctx.fill();
      ctx.restore();
    }
  }

  const grad = ctx.createLinearGradient(0, -r, 0, r);
  grad.addColorStop(0, spec.tipColor);
  grad.addColorStop(0.58, spec.midColor);
  grad.addColorStop(1, spec.baseColor);

  ctx.fillStyle = grad;
  tracePetal();
  ctx.fill();

  if (!spec.soft) {
    // Delicate mineral-ink petal edge for crisp foreground & mid readability
    ctx.strokeStyle = "rgba(185, 107, 115, 0.24)";
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Subtle central vein wash from base claw
    ctx.beginPath();
    ctx.moveTo(0, r * 0.82);
    ctx.quadraticCurveTo(skew * 0.4, 0, 0, notchY * 0.55);
    ctx.strokeStyle = "rgba(185, 107, 115, 0.22)";
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  ctx.restore();
  return canvas;
}

function createFrostSprite(color: string): HTMLCanvasElement {
  const size = 24;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const center = size / 2;
  const grad = ctx.createRadialGradient(center, center, 0, center, center, center);
  grad.addColorStop(0, color);
  grad.addColorStop(0.5, color);
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(center, center, center, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

function createSpriteSet(): SpriteSet {
  return {
    farPetal: createNotchedPetalSprite(PETAL_VARIANTS[0]),
    petals: PETAL_VARIANTS.slice(1).map(createNotchedPetalSprite),
    frostWhite: createFrostSprite("#FFFFFF"),
    frostRule: createFrostSprite("#DFCFCF"),
  };
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function createMotes(width: number, height: number): Mote[] {
  const isMobile = width < 768;
  // 28 motes desktop / 14 mobile across 3 sakura planes + subtle winter frost specks
  const heroCount = 4;
  const midCount = isMobile ? 4 : 10;
  const farCount = isMobile ? 4 : 10;
  const frostCount = isMobile ? 2 : 4;

  const motes: Mote[] = [];

  for (let i = 0; i < farCount; i++) {
    motes.push({
      plane: "far",
      spriteIndex: 0,
      x: Math.random() * width,
      y: Math.random() * height,
      vx: randRange(2, 6),
      size: randRange(4, 6),
      depth: randRange(0.42, 0.52),
      fallSpeed: randRange(11, 16),
      liftCoeff: randRange(0.22, 0.28),
      flutterAmp: randRange(2.5, 4.5),
      flutterFreq: randRange(0.9, 1.5),
      phase: Math.random() * Math.PI * 2,
      alpha: randRange(0.20, 0.32),
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: randRange(-0.35, 0.35),
      tiltPhase: Math.random() * Math.PI * 2,
      tiltSpeed: randRange(0.9, 1.6),
    });
  }

  for (let i = 0; i < midCount; i++) {
    motes.push({
      plane: "mid",
      spriteIndex: i % 4,
      x: Math.random() * width,
      y: Math.random() * height,
      vx: randRange(4, 9),
      size: randRange(7, 10),
      depth: randRange(0.80, 0.95),
      fallSpeed: randRange(15, 22),
      liftCoeff: randRange(0.21, 0.27),
      flutterAmp: randRange(4, 6.5),
      flutterFreq: randRange(1.1, 1.9),
      phase: Math.random() * Math.PI * 2,
      alpha: randRange(0.38, 0.54),
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: randRange(-0.55, 0.55),
      tiltPhase: Math.random() * Math.PI * 2,
      tiltSpeed: randRange(1.2, 2.2),
    });
  }

  for (let i = 0; i < heroCount; i++) {
    motes.push({
      plane: "hero",
      spriteIndex: i % 4,
      x: Math.random() * width,
      y: Math.random() * height,
      vx: randRange(6, 12),
      size: randRange(11, 14),
      depth: randRange(1.18, 1.32),
      fallSpeed: randRange(19, 26),
      liftCoeff: randRange(0.18, 0.23),
      flutterAmp: randRange(5, 7.5),
      flutterFreq: randRange(1.2, 2.1),
      phase: Math.random() * Math.PI * 2,
      alpha: randRange(0.55, 0.70),
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: randRange(-0.65, 0.65),
      tiltPhase: Math.random() * Math.PI * 2,
      tiltSpeed: randRange(1.4, 2.4),
    });
  }

  for (let i = 0; i < frostCount; i++) {
    motes.push({
      plane: "frost",
      spriteIndex: i % 2,
      x: Math.random() * width,
      y: Math.random() * height,
      vx: randRange(3, 7),
      size: randRange(2.2, 3.8),
      depth: randRange(0.55, 0.78),
      fallSpeed: randRange(9, 14),
      liftCoeff: randRange(0.14, 0.20),
      flutterAmp: randRange(2, 3.5),
      flutterFreq: randRange(0.7, 1.2),
      phase: Math.random() * Math.PI * 2,
      alpha: randRange(0.22, 0.38),
      rotation: 0,
      rotationSpeed: 0,
      tiltPhase: 0,
      tiltSpeed: 0,
    });
  }

  return motes;
}

export function AmbientCanvas({ enabled, paused = false }: AmbientCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef<boolean>(paused);
  pausedRef.current = paused;
  const loopControlsRef = useRef<{
    startLoop: () => void;
    stopLoop: () => void;
  } | null>(null);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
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

  useEffect(() => {
    if (!enabled || reducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const sprites = createSpriteSet();
    const petalDrawScale = SPRITE_CANVAS_SIZE / (SPRITE_PETAL_RADIUS * 2);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let motes = createMotes(width, height);
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const resize = () => {
      const nextWidth = window.innerWidth;
      const nextHeight = window.innerHeight;
      const wasMobile = width < 768;
      const isMobile = nextWidth < 768;
      width = nextWidth;
      height = nextHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (wasMobile !== isMobile) {
        motes = createMotes(width, height);
      }
    };

    resize();

    const tick = (now: number) => {
      if (pausedRef.current || document.hidden) {
        rafId = 0;
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < motes.length; i++) {
        const p = motes[i];
        const sampleTime = elapsed - (p.x * 0.00085 + p.y * 0.0004);
        const { windX } = getWindGust(sampleTime);
        const targetVx = windX * p.depth;
        p.vx += (targetVx - p.vx) * Math.min(1, dt * 2.4);

        const flutter = Math.sin(elapsed * p.flutterFreq + p.phase) * p.flutterAmp;
        const vy = p.fallSpeed - p.liftCoeff * Math.abs(p.vx) + flutter;

        p.x += p.vx * dt;
        p.y += vy * dt;

        if (p.plane !== "frost") {
          p.rotation += (p.rotationSpeed + p.vx * 0.0055) * dt;
          p.tiltPhase += (p.tiltSpeed + Math.abs(p.vx) * 0.025) * dt;
        }

        // Wrap both x and y cleanly around viewport margins
        if (p.x > width + WRAP_MARGIN) {
          p.x = -WRAP_MARGIN;
        } else if (p.x < -WRAP_MARGIN) {
          p.x = width + WRAP_MARGIN;
        }

        if (p.y > height + WRAP_MARGIN) {
          p.y = -WRAP_MARGIN;
          p.x = Math.random() * width;
        } else if (p.y < -WRAP_MARGIN) {
          p.y = height + WRAP_MARGIN;
        }

        if (p.plane === "frost") {
          const frostSprite =
            p.spriteIndex === 0 ? sprites.frostWhite : sprites.frostRule;
          const half = p.size / 2;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.drawImage(frostSprite, p.x - half, p.y - half, p.size, p.size);
          ctx.restore();
        } else {
          const sprite =
            p.plane === "far"
              ? sprites.farPetal
              : sprites.petals[p.spriteIndex];
          const drawSize = p.size * petalDrawScale;
          const half = drawSize / 2;
          const tiltScaleY = 0.32 + 0.68 * Math.abs(Math.cos(p.tiltPhase));

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.scale(1, tiltScaleY);
          ctx.globalAlpha = p.alpha;
          ctx.drawImage(sprite, -half, -half, drawSize, drawSize);
          ctx.restore();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (pausedRef.current || document.hidden || rafId !== 0) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    loopControlsRef.current = { startLoop, stopLoop };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);

    if (!pausedRef.current && !document.hidden) {
      startLoop();
    }

    return () => {
      stopLoop();
      loopControlsRef.current = null;
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [enabled, reducedMotion]);

  useEffect(() => {
    if (!enabled || reducedMotion) return;
    const controls = loopControlsRef.current;
    if (!controls) return;
    if (paused) {
      controls.stopLoop();
    } else {
      controls.startLoop();
    }
  }, [enabled, paused, reducedMotion]);

  if (!enabled || reducedMotion) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 w-full h-full"
    />
  );
}
