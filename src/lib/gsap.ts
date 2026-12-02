import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { CustomEase } from "gsap/CustomEase";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { Flip } from "gsap/Flip";
import { MorphSVGPlugin } from "gsap/MorphSVGPlugin";
import { Physics2DPlugin } from "gsap/Physics2DPlugin";
import { SplitText } from "gsap/SplitText";

let isRegistered = false;

function registerOnce(): void {
  if (isRegistered) return;
  isRegistered = true;

  const optionalPlugins = [
    useGSAP,
    CustomEase,
    DrawSVGPlugin,
    Flip,
    SplitText,
    MorphSVGPlugin,
    Physics2DPlugin,
  ].filter(Boolean);

  try {
    gsap.registerPlugin(...optionalPlugins);
  } catch {
    // Fallback: register each plugin individually so one failure never blocks the rest
    for (const plugin of optionalPlugins) {
      try {
        gsap.registerPlugin(plugin);
      } catch {
        // Ignore unavailable optional plugin
      }
    }
  }

  try {
    if (typeof CustomEase !== "undefined" && CustomEase.create) {
      CustomEase.create(
        "paperDetent",
        "M0,0 C0.18,0.88 0.28,1.06 0.48,1.02 0.7,0.99 0.84,1 1,1"
      );
      CustomEase.create(
        "inkFlow",
        "M0,0 C0.22,0.04 0.32,0.68 0.56,0.9 0.74,1 0.88,1 1,1"
      );
      CustomEase.create(
        "ribbonSettle",
        "M0,0 C0.14,0.65 0.28,0.94 0.54,0.99 0.76,1 0.9,1 1,1"
      );
    }
  } catch {
    // CustomEase creation failed; standard GSAP eases remain available
  }
}

registerOnce();

export const EASES = {
  paperDetent: "paperDetent",
  inkFlow: "inkFlow",
  ribbonSettle: "ribbonSettle",
} as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export {
  gsap,
  useGSAP,
  CustomEase,
  DrawSVGPlugin,
  Flip,
  MorphSVGPlugin,
  Physics2DPlugin,
  SplitText,
};
