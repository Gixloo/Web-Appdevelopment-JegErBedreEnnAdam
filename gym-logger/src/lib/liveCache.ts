import { useLiveQuery } from 'dexie-react-hooks';

/*
 * useLiveQuery gir `undefined` (eller standardverdien) i første tegning, så hver side blinket tom og hoppet når
 * dataene kom. Her huskes siste svar per nøkkel: når siden åpnes igjen, tegnes den med en gang med forrige data,
 * og oppdateres når den ferske spørringen er ferdig. Tømmes ved bytte av bruker (App.tsx).
 * useLiveQuery returns undefined (or its default) on the first render, so pages flashed empty and jumped when
 * data arrived. This remembers the last result per key: a revisited page renders at once with the previous data
 * and updates when the fresh query resolves. Cleared when the user changes (App.tsx).
 */

const MAX = 80;
const cache = new Map<string, unknown>();

function remember(key: string, value: unknown) {
  if (cache.get(key) === value) return;
  cache.delete(key);
  cache.set(key, value);
  // Eldste ut først. Oldest out first.
  if (cache.size > MAX) cache.delete(cache.keys().next().value!);
}

/**
 * Fyll nøkkelen på forhånd (i ledig tid), så første besøk også tegnes med en gang. Ikke om den alt er fylt.
 * Fill a key ahead of time (in idle time) so even the first visit renders at once. Skipped if already filled.
 */
export async function primeLiveCache<T>(key: string, querier: () => Promise<T>) {
  if (cache.has(key)) return;
  try {
    const value = await querier();
    if (!cache.has(key)) remember(key, value);
  } catch {
    // Siden henter dataene selv når den åpnes. The page loads its own data when opened.
  }
}

/** Glem alt (ny bruker eller utlogging). Forget everything (new user or sign-out). */
export function clearLiveCache() {
  cache.clear();
}

/**
 * Som useLiveQuery, men med en nøkkel som sier hva spørringen henter (ta med det som skiller, f.eks. en id).
 * Like useLiveQuery, with a key naming what the query reads (include whatever distinguishes it, e.g. an id).
 */
export function useCachedLiveQuery<T>(key: string, querier: () => Promise<T> | T, deps: unknown[]): T | undefined;
export function useCachedLiveQuery<T, D>(key: string, querier: () => Promise<T> | T, deps: unknown[], fallback: D): T | D;
export function useCachedLiveQuery<T, D>(key: string, querier: () => Promise<T> | T, deps: unknown[], fallback?: D): T | D | undefined {
  // I en boks, så et ferdig svar som selv er `undefined` (f.eks. ingen pågående økt) skilles fra «ikke klar».
  // Boxed, so a finished answer that is itself undefined (e.g. no active workout) differs from "not ready".
  const live = useLiveQuery(async () => ({ value: await querier() }), deps);
  if (live) {
    remember(key, live.value);
    return live.value;
  }
  return cache.has(key) ? (cache.get(key) as T) : fallback;
}
