import { supabase } from './supabase';

// Krasj og synkfeil sendes til public.client_errors (016_reports_errors.sql), så eieren ser feil uten at noen
// må si fra. Aldri bruker-id, e-post, navn, brukernavn eller treningsdata: meldingen vaskes før den sendes,
// og ruten gjøres generell (/u/:handle, /history/:id). Høyst 5 per økt i appen, og samme melding bare én gang.

export type ErrorSource = 'render' | 'error' | 'promise' | 'sync';

/** Fjerner alt som kan være personlig eller data fra en feilmelding/stack. */
export function sanitize(text: string): string {
  return (
    text
      // Postgres legger hele raden i meldingen («Failing row contains (…)») og nøkkelverdier («Key (id)=(…)»)
      .replace(/Failing row contains \([\s\S]*?\)\.?/gi, 'Failing row contains (…)')
      .replace(/\(([^()]*)\)=\(([^()]*)\)/g, '($1)=(…)')
      .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '<e-post>')
      .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<id>')
      .replace(/@[a-z0-9_.]{3,20}\b/gi, '@<bruker>')
      // Tall med 4+ sifre (kan være vekter, tider, id-er) – men ikke filposisjoner som :123:45
      .replace(/(?<![:\d])\d{4,}(?![:\d])/g, '<n>')
      // Tokens og nøkler
      .replace(/\b(eyJ[\w-]+\.[\w-]+\.[\w-]+|sb_[a-z]+_[\w-]+|re_[\w]+)\b/g, '<nøkkel>')
  );
}

/** Ruten uten id-er og brukernavn. */
export function normalizeRoute(path: string): string {
  const p = path.replace(/^#/, '').split('?')[0] || '/';
  return p
    .replace(/^\/u\/[^/]+/, '/u/:handle')
    .replace(/^\/(history|exercise|routines|summary|challenge)\/(?!new$)[^/]+/, '/$1/:id')
    .slice(0, 200);
}

/** Grov enhet og nettleser, f.eks. «iOS Safari (app)». Ikke hele nettleserstrengen. */
export function platformOf(ua: string, standalone: boolean): string {
  const os = /iphone|ipad|ipod/i.test(ua)
    ? 'iOS'
    : /android/i.test(ua)
      ? 'Android'
      : /mac os/i.test(ua)
        ? 'macOS'
        : /windows/i.test(ua)
          ? 'Windows'
          : /linux/i.test(ua)
            ? 'Linux'
            : 'Annet';
  const br = /edg\//i.test(ua)
    ? 'Edge'
    : /firefox|fxios/i.test(ua)
      ? 'Firefox'
      : /chrome|crios/i.test(ua)
        ? 'Chrome'
        : /safari/i.test(ua)
          ? 'Safari'
          : 'Annet';
  return `${os} ${br}${standalone ? ' (app)' : ''}`;
}

type Rpc = (fn: 'log_client_error', args: Record<string, string | null>) => PromiseLike<unknown>;

/** Lager en rapportør (egen funksjon, så den kan testes uten Supabase). */
export function createReporter(rpc: Rpc | null, env: () => { route: string; platform: string; online: boolean; version: string }, max = 5) {
  let sent = 0;
  const seen = new Set<string>();
  return function report(err: unknown, source: ErrorSource) {
    if (!rpc || sent >= max) return;
    const e = env();
    // Uten nett er synkfeil forventet, og meldingen kommer uansett ikke fram.
    if (!e.online) return;
    const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : String((err as { message?: unknown })?.message ?? err);
    if (source === 'sync' && /failed to fetch|networkerror|load failed|network request failed/i.test(raw)) return;
    const message = sanitize(raw).trim().slice(0, 500);
    if (!message || seen.has(message)) return;
    seen.add(message);
    sent++;
    const stack = err instanceof Error && err.stack ? sanitize(err.stack).slice(0, 4096) : null;
    try {
      void Promise.resolve(
        rpc('log_client_error', { app_version: e.version, message, stack, route: e.route, platform: e.platform, source }),
      ).catch(() => {});
    } catch {
      /* rapportering skal aldri lage nye feil */
    }
  };
}

const standalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);

/** Send en feil (no-op uten Supabase, f.eks. i lokal modus og i tester). */
export const reportError = createReporter(supabase ? (fn, args) => supabase!.rpc(fn, args) : null, () => ({
  route: typeof location === 'undefined' ? '/' : normalizeRoute(location.hash),
  platform: typeof navigator === 'undefined' ? 'Annet' : platformOf(navigator.userAgent, !!standalone()),
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  version: typeof __APP_VERSION__ === 'undefined' ? '' : __APP_VERSION__,
}));
