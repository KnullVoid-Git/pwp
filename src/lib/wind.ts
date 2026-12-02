/**
 * Deterministic wind-gust curve for synchronized sakura petal drift and bough sway.
 * Combines two non-harmonic sine waves so calm downward drifting periods
 * are punctuated by graceful 3-5 second horizontal wind sweeps.
 */
export function getWindGust(tSeconds: number): { gust: number; windX: number } {
  const raw =
    0.62 * Math.sin(tSeconds * 0.31) + 0.38 * Math.sin(tSeconds * 0.14 + 1.35);
  const gust = Math.pow(Math.max(0, raw), 1.6);
  const windX = 8 + 95 * gust;
  return { gust, windX };
}
