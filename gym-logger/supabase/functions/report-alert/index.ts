// Supabase Edge Function: e-post til eieren når noen rapporterer en bruker eller en økt.
// Kalles av databasen (trigger «reports_alert», se migrations/016_reports_errors.sql) med rapportens id.
// Hemmeligheter (supabase secrets set): REPORT_ALERT_SECRET, RESEND_API_KEY, REPORT_ALERT_TO (eierens e-post).
// Deploy: supabase functions deploy report-alert --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const env = (k: string) => Deno.env.get(k) ?? '';

/** Sammenligning som tar like lang tid uansett hvor tidlig strengene er ulike. */
function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

Deno.serve(async (req) => {
  const missing = ['REPORT_ALERT_SECRET', 'RESEND_API_KEY', 'REPORT_ALERT_TO', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'].filter(
    (k) => !env(k),
  );
  if (missing.length) {
    console.error('report-alert: mangler hemmeligheter', missing);
    return new Response(`missing secrets: ${missing.join(', ')}`, { status: 500 });
  }
  if (!safeEqual(req.headers.get('x-report-secret') ?? '', env('REPORT_ALERT_SECRET'))) return new Response('forbidden', { status: 403 });

  const { report_id } = (await req.json().catch(() => ({}))) as { report_id?: string };
  if (!report_id) return new Response('report_id mangler', { status: 400 });

  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  const { data: r, error } = await db.from('reports').select('*').eq('id', report_id).maybeSingle();
  if (error || !r) return new Response(error?.message ?? 'fant ikke rapporten', { status: 404 });
  const { data: people } = await db.from('social_profiles').select('user_id, handle, display_name').in('user_id', [r.reporter, r.target]);
  const who = (id: string) => {
    const p = people?.find((x) => x.user_id === id);
    return p ? `${p.display_name} (@${p.handle})` : id;
  };
  let activity = '';
  if (r.activity_id) {
    const { data: a } = await db
      .from('activities')
      .select('name, started_at')
      .eq('user_id', r.target)
      .eq('id', r.activity_id)
      .maybeSingle();
    activity = a ? `Økt: «${a.name}» (${a.started_at}), id ${r.activity_id}` : `Økt-id: ${r.activity_id} (finnes ikke lenger)`;
  }

  const text = [
    'Ny rapport i RepGrade',
    '',
    `Rapportert: ${who(r.target)}`,
    `Fra: ${who(r.reporter)}`,
    activity,
    `Grunn: ${r.reason}`,
    `Tid: ${r.created_at}`,
    '',
    `Rapport-id: ${r.id}`,
    'Behandle: se supabase/admin/moderation.sql (Supabase → SQL Editor).',
  ]
    .filter((l) => l !== undefined)
    .join('\n');

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'RepGrade <noreply@repgrade.app>',
      to: [env('REPORT_ALERT_TO')],
      subject: `Ny rapport: ${who(r.target)}`,
      text,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    console.error('report-alert: Resend svarte', res.status, body);
    return new Response(`resend ${res.status}`, { status: 502 });
  }
  return new Response('sendt');
});
