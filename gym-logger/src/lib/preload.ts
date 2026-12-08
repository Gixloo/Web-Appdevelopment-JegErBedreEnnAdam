import { createElement, lazy, type ComponentType } from 'react';

// Sider med grafer og matvaretabellen er store, så de ligger i egne filer. De lastes i ledig tid etter oppstart
// (og når en fane trykkes), så de er klare før de åpnes i stedet for å vise en tom side første gang.
// Big pages live in their own chunks. They load in idle time after start-up (and on tab press),
// so they are ready before they open instead of showing a blank page the first time.

// Ferdig lastede sider. Loaded pages.
const ready = {
  progress: null as ComponentType | null,
  exercise: null as ComponentType | null,
  food: null as ComponentType | null,
};

const loaders = {
  progress: () => import('../features/progress/ProgressList').then((m) => (ready.progress = m.ProgressList)),
  exercise: () => import('../features/exercise/ExerciseDetail').then((m) => (ready.exercise = m.ExerciseDetail)),
  food: () => import('../features/food/FoodPage').then((m) => (ready.food = m.FoodPage)),
};

export type PageName = keyof typeof loaders;

/**
 * Som lazy(), men er siden allerede lastet (i ledig tid eller ved berøring), tegnes den med en gang. Ellers venter
 * React på import() selv om filen er lastet, og viser et tomt øyeblikk første gang.
 * Like lazy(), but a page that is already loaded renders at once; otherwise React suspends on import() even for
 * a loaded file and shows an empty moment the first time.
 */
function lazyPage(name: PageName) {
  const Lazy = lazy(() => loaders[name]().then((c) => ({ default: c })));
  return function Page() {
    const C = ready[name];
    return createElement(C ?? Lazy);
  };
}

export const ProgressList = lazyPage('progress');
export const ExerciseDetail = lazyPage('exercise');
export const FoodPage = lazyPage('food');

/** Last én side nå (f.eks. når fanen trykkes). Feil ignoreres: siden lastes på vanlig måte når den åpnes. */
export function preloadPage(name: PageName) {
  void loaders[name]().catch(() => {});
}

type IdleWindow = Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number };

/** Kjør når nettleseren har ledig tid (Safari mangler requestIdleCallback, så da etter en kort pause). */
export function whenIdle(cb: () => void) {
  const w = window as IdleWindow;
  if (w.requestIdleCallback) w.requestIdleCallback(cb, { timeout: 3000 });
  else setTimeout(cb, 200);
}

let started = false;

/**
 * Forhåndslast de store sidene etter oppstart, én om gangen i ledig tid, så det ikke tar tid fra første visning.
 * Hoppes over med «Spar data». Preload the big pages after start-up, one per idle slot; skipped with Save-Data.
 */
export function preloadPagesWhenIdle(delayMs = 1200) {
  if (started || typeof window === 'undefined') return;
  started = true;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return;
  const queue: PageName[] = ['progress', 'exercise', 'food'];
  const next = () => {
    const name = queue.shift();
    if (!name) return;
    whenIdle(() => {
      loaders[name]()
        .catch(() => {})
        .finally(next);
    });
  };
  setTimeout(next, delayMs);
}
