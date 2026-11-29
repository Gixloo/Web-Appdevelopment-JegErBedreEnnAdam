// Tester logikken i Edge-funksjonen supabase/functions/rest-alarms (handler.ts).
import { describe, expect, it, vi } from 'vitest';
import { handle, safeEqual, type Alarm, type Deps, type Subscription } from '../../supabase/functions/rest-alarms/handler';

const SECRETS: Record<string, string> = {
  CRON_SECRET: 'hemmelig',
  VAPID_PUBLIC_KEY: 'pub',
  VAPID_PRIVATE_KEY: 'priv',
  SUPABASE_URL: 'https://x.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'service',
};
const req = (secret?: string) =>
  new Request('https://f/rest-alarms', { method: 'POST', headers: secret ? { 'x-cron-secret': secret } : {} });
const alarm = (user_id: string, endpoint: string | null = null): Alarm => ({
  user_id,
  endpoint,
  title: 'Pausen er over',
  body: 'Benkpress – neste set',
});
const sub = (user_id: string, endpoint: string): Subscription => ({ user_id, endpoint, p256dh: 'p', auth: 'a' });

function deps(over: Partial<Deps> = {}, env = SECRETS): Deps & { logs: unknown[][] } {
  const logs: unknown[][] = [];
  return {
    env: (k) => env[k] ?? '',
    takeDue: vi.fn(async () => ({ data: [] as Alarm[], error: null })),
    subscriptions: vi.fn(async () => ({ data: [] as Subscription[], error: null })),
    removeSubscription: vi.fn(async () => {}),
    send: vi.fn(async () => {}),
    log: (...a) => logs.push(a),
    logs,
    ...over,
  };
}

describe('rest-alarms', () => {
  it('safeEqual', () => {
    expect(safeEqual('hemmelig', 'hemmelig')).toBe(true);
    expect(safeEqual('hemmelig', 'hemmelik')).toBe(false);
    expect(safeEqual('hemmelig', 'hemmeli')).toBe(false);
    expect(safeEqual('', 'x')).toBe(false);
  });

  it('manglende hemmeligheter gir en tydelig 500 med navnene (ikke verdiene)', async () => {
    const d = deps({}, { ...SECRETS, VAPID_PRIVATE_KEY: '', CRON_SECRET: '' });
    const r = await handle(req('hemmelig'), d);
    expect(r.status).toBe(500);
    expect(await r.text()).toBe('missing secrets: CRON_SECRET, VAPID_PRIVATE_KEY');
    expect(d.takeDue).not.toHaveBeenCalled();
  });

  it('feil eller manglende hemmelighet gir 403 og rører ingenting', async () => {
    for (const s of [undefined, 'feil', 'hemmelig2', 'hemmeli']) {
      const d = deps();
      expect((await handle(req(s), d)).status).toBe(403);
      expect(d.takeDue).not.toHaveBeenCalled();
    }
  });

  it('sender til enheten som startet pausen, og rydder bort utgåtte abonnementer', async () => {
    const d = deps({
      takeDue: async () => ({ data: [alarm('u1', 'https://fcm.googleapis.com/a'), alarm('u2')], error: null }),
      subscriptions: async () => ({
        data: [
          sub('u1', 'https://fcm.googleapis.com/a'),
          sub('u1', 'https://fcm.googleapis.com/b'),
          sub('u2', 'https://web.push.apple.com/c'),
        ],
        error: null,
      }),
    });
    (d.send as ReturnType<typeof vi.fn>).mockImplementation(async (s: Subscription) => {
      if (s.user_id === 'u2') throw Object.assign(new Error('gone'), { statusCode: 410 });
    });
    const r = await handle(req('hemmelig'), d);
    expect(await r.json()).toEqual({ alarms: 2, sent: 1, failed: 0, removed: 1 });
    expect(d.send).toHaveBeenCalledTimes(2);
    expect((d.send as ReturnType<typeof vi.fn>).mock.calls[0][0].endpoint).toBe('https://fcm.googleapis.com/a');
    expect(d.removeSubscription).toHaveBeenCalledWith('https://web.push.apple.com/c');
  });

  it('teller og logger mislykkede sendinger uten innholdet i varselet', async () => {
    const d = deps({
      takeDue: async () => ({ data: [alarm('u1')], error: null }),
      subscriptions: async () => ({ data: [sub('u1', 'https://fcm.googleapis.com/secret-token-123')], error: null }),
      send: async () => {
        throw Object.assign(new Error('boom'), { statusCode: 500 });
      },
    });
    const r = await handle(req('hemmelig'), d);
    expect(await r.json()).toEqual({ alarms: 1, sent: 0, failed: 1, removed: 0 });
    expect(d.removeSubscription).not.toHaveBeenCalled();
    const logged = JSON.stringify(d.logs);
    expect(logged).toContain('fcm.googleapis.com');
    expect(logged).not.toContain('secret-token-123');
    expect(logged).not.toContain('Benkpress');
  });

  it('feil fra databasen gir 500', async () => {
    const d = deps({ takeDue: async () => ({ data: null, error: { message: 'db nede' } }) });
    expect((await handle(req('hemmelig'), d)).status).toBe(500);
    const d2 = deps({
      takeDue: async () => ({ data: [alarm('u1')], error: null }),
      subscriptions: async () => ({ data: null, error: { message: 'db nede' } }),
    });
    const r = await handle(req('hemmelig'), d2);
    expect(r.status).toBe(500);
    expect(await r.json()).toMatchObject({ alarms: 1, failed: 1 });
  });

  it('ingen forfalte alarmer', async () => {
    expect(await (await handle(req('hemmelig'), deps())).text()).toBe('ingen');
  });
});
