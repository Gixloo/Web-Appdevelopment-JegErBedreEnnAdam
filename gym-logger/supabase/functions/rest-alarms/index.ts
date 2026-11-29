// Supabase Edge Function: sender «pausen er over»-varsler som har forfalt.
// Kalles av databasejobben «rest-alarms» (se migrations/010_push.sql) hvert 5. sekund når noe er forfalt.
// Hemmeligheter (supabase secrets set): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_SECRET.
// Deploy: supabase functions deploy rest-alarms --no-verify-jwt
// Logikken ligger i handler.ts (testes i src/lib/restAlarms.test.ts).
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import webpush from 'npm:web-push@3.6.7';
import { handle, REQUIRED_SECRETS } from './handler.ts';

const env = (k: string) => Deno.env.get(k) ?? '';
// Klienten og VAPID settes opp først når alle hemmelighetene finnes (ellers svarer handle med en tydelig 500).
let ready = false;
let db: ReturnType<typeof createClient>;
function setup() {
  if (ready || REQUIRED_SECRETS.some((k) => !env(k))) return;
  webpush.setVapidDetails(env('VAPID_SUBJECT') || 'mailto:noreply@repgrade.app', env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'));
  db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  ready = true;
}

Deno.serve((req) => {
  setup();
  return handle(req, {
    env,
    takeDue: () => db.from('rest_alarms').delete().lte('send_at', new Date().toISOString()).select(),
    subscriptions: (users) => db.from('push_subscriptions').select('*').in('user_id', users),
    removeSubscription: (endpoint) => db.from('push_subscriptions').delete().eq('endpoint', endpoint),
    send: (s, payload) =>
      webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60, urgency: 'high' }),
    log: (msg, detail) => console.error(msg, detail ?? ''),
  });
});
