import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/** Hovedfanene i bunnmenyen: bytte mellom dem tones, alt annet glir. */
const TABS = new Set(['/', '/history', '/social', '/progress', '/profile', '/workout']);

export type NavDirection = 'forward' | 'back' | 'fade';

/** Retning for en navigasjon: tilbake (POP til lavere indeks), fram, eller fane-bytte. */
export function navDirection(
  fromPath: string,
  toPath: string,
  type: 'POP' | 'PUSH' | 'REPLACE',
  fromIdx: number | null,
  toIdx: number | null,
): NavDirection {
  if (TABS.has(fromPath) && TABS.has(toPath)) return 'fade';
  if (type === 'POP') return fromIdx !== null && toIdx !== null && toIdx > fromIdx ? 'forward' : 'back';
  if (type === 'REPLACE') return 'fade';
  return 'forward';
}

/**
 * Hvor siden skal rulles når den vises: tilbake gir forrige plass, en fane får plassen den hadde sist (som på iPhone),
 * et nytt trykk på fanen du står på ruller til toppen, og en ny side starter øverst. `null`: la rullingen være.
 * Where to scroll when a page shows: back restores the old spot, a tab returns to where it was (as on iPhone),
 * tapping the current tab again scrolls to the top, and a new page starts at the top. null: leave it alone.
 */
export function scrollTarget(
  from: { path: string; search: string },
  to: { path: string; search: string },
  type: 'POP' | 'PUSH' | 'REPLACE',
  saved: number | undefined,
  savedTab: number | undefined,
): { y: number; smooth?: boolean } | null {
  if (from.path === to.path) {
    // Samme side: bare et nytt trykk på samme fane (samme adresse) ruller til toppen; filtre i adressen gjør ingenting.
    if (type !== 'POP' && from.search === to.search && TABS.has(to.path)) return { y: 0, smooth: true };
    return type === 'POP' && saved !== undefined ? { y: saved } : null;
  }
  if (type === 'POP') return { y: saved ?? 0 };
  if (TABS.has(from.path) && TABS.has(to.path)) return { y: savedTab ?? 0 };
  return { y: 0 };
}

const historyIdx = () => {
  const idx = (window.history.state as { idx?: number } | null)?.idx;
  return typeof idx === 'number' ? idx : null;
};

// Rulleplass per historikk-oppføring og per fane. Scroll position per history entry and per tab.
const byKey = new Map<string, number>();
const byTab = new Map<string, number>();

// Appen styrer rullingen selv; ellers hopper nettleseren til en gammel plass før siden har tegnet innholdet.
// The app restores scroll itself; otherwise the browser jumps to an old spot before the page has its content.
if (typeof history !== 'undefined' && 'scrollRestoration' in history) history.scrollRestoration = 'manual';

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Rull til y så snart siden er høy nok (innholdet kan komme litt etter første tegning), i opptil ett sekund.
 * Stopper hvis brukeren selv begynner å rulle. Scroll to y once the page is tall enough, for up to a second;
 * stops if the user starts scrolling.
 */
function restoreScroll(y: number, smooth: boolean): () => void {
  const root = document.scrollingElement ?? document.documentElement;
  const go = (top: number) => window.scrollTo({ top, behavior: smooth && !reducedMotion() ? 'smooth' : 'instant' });
  if (y <= 0 || root.scrollHeight - window.innerHeight >= y) {
    go(y);
    return () => {};
  }
  let raf = 0;
  const t0 = performance.now();
  const stop = () => {
    cancelAnimationFrame(raf);
    removeEventListener('wheel', stop);
    removeEventListener('touchstart', stop);
  };
  addEventListener('wheel', stop, { passive: true, once: true });
  addEventListener('touchstart', stop, { passive: true, once: true });
  const tick = () => {
    const max = root.scrollHeight - window.innerHeight;
    if (max >= y || performance.now() - t0 > 1000) {
      go(Math.min(y, max));
      stop();
    } else raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return stop;
}

/**
 * Myk overgang mellom sider: ny side glir inn fra høyre, tilbake glir inn fra venstre, og
 * fanene i bunnmenyen tones. Bare transform og opasitet, så det er billig. Slått av ved redusert bevegelse.
 * Husker også rulleplassen, så «tilbake» og fanebytte kommer dit du var.
 * Soft page transitions (transform and opacity only, off with reduced motion), and scroll restoration so back
 * and tab switches land where you were.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const location = useLocation();
  const type = useNavigationType();
  const prev = useRef<{ path: string; search: string; idx: number | null; key: string } | null>(null);
  const dir = useRef<NavDirection | null>(null);
  const scroll = useRef<{ y: number; smooth?: boolean } | null>(null);
  if (prev.current?.key !== location.key) {
    const idx = historyIdx();
    const from = prev.current;
    if (from) {
      // Den gamle siden står fortsatt i DOM-en her, så rulleplassen er dens egen. The old page is still in the DOM.
      byKey.set(from.key, window.scrollY);
      if (TABS.has(from.path)) byTab.set(from.path, window.scrollY);
      dir.current = navDirection(from.path, location.pathname, type, from.idx, idx);
      scroll.current = scrollTarget(
        from,
        { path: location.pathname, search: location.search },
        type,
        byKey.get(location.key),
        byTab.get(location.pathname),
      );
    } else {
      dir.current = null;
      scroll.current = null;
    }
    prev.current = { path: location.pathname, search: location.search, idx, key: location.key };
  }
  // Før første tegning av den nye siden, så den ikke vises et øyeblikk på feil sted. Before the new page paints.
  useLayoutEffect(() => {
    const s = scroll.current;
    if (!s) return;
    return restoreScroll(s.y, !!s.smooth);
  }, [location.key]);
  return (
    <div key={location.pathname} className={dir.current ? `page-${dir.current}` : undefined}>
      {children}
    </div>
  );
}
