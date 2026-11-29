// Logikken i rest-alarms, uten Deno- eller npm-avhengigheter, så den kan testes med Vitest
// (src/lib/restAlarms.test.ts). index.ts kobler den til Supabase og web-push.
// The rest-alarms logic without runtime dependencies, so it can be unit tested.

export const REQUIRED_SECRETS = [
  'CRON_SECRET',
  'VAPID_PUBLIC_KEY',
  'VAPID_PRIVATE_KEY',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
] as const;

/** Sammenligning som tar like lang tid uansett hvor tidlig strengene er ulike. Constant-time compare. */
export function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export interface Alarm {
  user_id: string;
  endpoint: string | null;
  title: string;
  body: string;
}
export interface Subscription {
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}
export interface Deps {
  env: (k: string) => string;
  /** Henter og sletter forfalte alarmer i ett steg. */
  takeDue: () => Promise<{ data: Alarm[] | null; error: { message: string } | null }>;
  subscriptions: (users: string[]) => Promise<{ data: Subscription[] | null; error: { message: string } | null }>;
  removeSubscription: (endpoint: string) => Promise<unknown>;
  send: (sub: Subscription, payload: string) => Promise<unknown>;
  log: (msg: string, detail?: Record<string, unknown>) => void;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Bare vertsnavnet til push-tjenesten (f.eks. fcm.googleapis.com), aldri hele endepunktet eller innholdet. */
const host = (endpoint: string) => {
  try {
    return new URL(endpoint).host;
  } catch {
    return 'ugyldig';
  }
};

export async function handle(req: Request, d: Deps): Promise<Response> {
  const missing = REQUIRED_SECRETS.filter((k) => !d.env(k));
  if (missing.length) {
    d.log('rest-alarms: mangler hemmeligheter', { missing });
    return new Response(`missing secrets: ${missing.join(', ')}`, { status: 500 });
  }
  if (!safeEqual(req.headers.get('x-cron-secret') ?? '', d.env('CRON_SECRET'))) return new Response('forbidden', { status: 403 });

  const { data: due, error } = await d.takeDue();
  if (error) {
    d.log('rest-alarms: kunne ikke hente alarmer', { error: error.message });
    return new Response(error.message, { status: 500 });
  }
  if (!due?.length) return new Response('ingen');

  const users = [...new Set(due.map((a) => a.user_id))];
  const { data: subs, error: subsError } = await d.subscriptions(users);
  if (subsError) {
    // Alarmene er allerede tatt ut; uten abonnementer kan de ikke sendes. Si fra tydelig.
    d.log('rest-alarms: kunne ikke hente abonnementer', { error: subsError.message, alarms: due.length });
    return json({ alarms: due.length, sent: 0, failed: due.length, removed: 0, error: 'subscriptions' }, 500);
  }

  let sent = 0;
  let failed = 0;
  let removed = 0;
  await Promise.all(
    (subs ?? []).map(async (s) => {
      const alarm = due.find((a) => a.user_id === s.user_id);
      // Bare enheten som startet pausen (eldre alarmer uten endepunkt går til alle brukerens enheter).
      if (!alarm || (alarm.endpoint && alarm.endpoint !== s.endpoint)) return;
      try {
        await d.send(s, JSON.stringify({ title: alarm.title, body: alarm.body, tag: 'rest' }));
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        // Abonnementet finnes ikke lenger (appen er fjernet eller varsler skrudd av): rydd bort.
        if (code === 404 || code === 410) {
          await d.removeSubscription(s.endpoint);
          removed++;
        } else {
          failed++;
          // Ikke logg tittel/tekst (de sier hvilken øvelse som er neste) eller hele endepunktet.
          d.log('rest-alarms: sending feilet', { status: code ?? null, host: host(s.endpoint) });
        }
      }
    }),
  );
  if (failed) d.log('rest-alarms: oppsummering', { alarms: due.length, sent, failed, removed });
  return json({ alarms: due.length, sent, failed, removed });
}
