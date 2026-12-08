// Runde akseverdier og få, jevnt fordelte datoer under grafene. Rene funksjoner, så de kan testes.
// Clean axis values and a few evenly spread dates under the charts. Pure functions, easy to test.

/** Et «pent» steg (1, 2, 2,5 eller 5 × 10^k) nær `raw`. A clean step near `raw`. */
export function niceStep(raw: number): number {
  if (!(raw > 0)) return 1;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow;
}

/**
 * Y-akse med runde tall og høyst `count` intervaller. `zero` låser bunnen til 0 (stolper).
 * `integer` gir hele steg (antall økter). Y axis with round ticks; `zero` pins the floor at 0 (bars).
 */
export function niceTicks(
  min: number,
  max: number,
  { count = 4, zero = false, integer = false }: { count?: number; zero?: boolean; integer?: boolean } = {},
): { domain: [number, number]; ticks: number[] } {
  let lo = zero ? 0 : Math.min(min, max);
  let hi = Math.max(min, max, lo);
  if (hi === lo) {
    // Én verdi eller bare nuller: gi grafen litt luft. A single value: give it some room.
    if (hi === 0) hi = integer ? 4 : 1;
    else if (zero) hi = hi * 1.25;
    else {
      lo -= Math.abs(lo) * 0.05 || 1;
      hi += Math.abs(hi) * 0.05 || 1;
    }
  }
  let step = niceStep((hi - lo) / count);
  if (integer) step = Math.max(1, Math.round(step));
  const start = Math.floor(lo / step) * step;
  let end = Math.ceil(hi / step) * step;
  // Siste punkt rett på taket blir klemt mot kanten; ett steg til når det er god plass. Avoid hugging the top.
  if (end === hi && !zero && (end - start) / step < count) end += step;
  const ticks: number[] = [];
  for (let v = start; v <= end + step / 1e6; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return { domain: [ticks[0], ticks[ticks.length - 1]], ticks };
}

/**
 * Hvilke punkter (indekser) som får en dato under grafen: høyst `max`, jevnt fordelt, og alltid det nyeste.
 * Which points get an axis label: at most `max`, evenly spread, always including the newest.
 */
export function labelIndices(n: number, max = 5): number[] {
  if (n <= 0) return [];
  if (n <= max) return Array.from({ length: n }, (_, i) => i);
  const step = Math.ceil((n - 1) / (max - 1));
  const out: number[] = [];
  for (let i = n - 1; i >= 0; i -= step) out.unshift(i);
  return out;
}

/**
 * Datoer for en tidsakse: punktene nærmest `count` jevnt fordelte tidspunkter, uten duplikater.
 * Ticks for a time axis: the points nearest `count` evenly spaced moments, no duplicates.
 */
export function timeTicks(times: number[], count = 4): number[] {
  if (times.length <= count) return [...new Set(times)];
  const a = times[0];
  const b = times[times.length - 1];
  const picked = new Set<number>();
  for (let k = 0; k < count; k++) {
    const target = a + ((b - a) * k) / (count - 1);
    picked.add(times.reduce((best, x) => (Math.abs(x - target) < Math.abs(best - target) ? x : best)));
  }
  return [...picked].sort((x, y) => x - y);
}
