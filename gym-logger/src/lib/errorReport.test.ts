import { describe, expect, it } from 'vitest';
import { createReporter, normalizeRoute, platformOf, sanitize } from './errorReport';

describe('feilrapporter er uten personopplysninger', () => {
  it('vasker bort e-post, id-er, brukernavn, rader fra databasen, tall og nøkler', () => {
    expect(sanitize('new row violates check constraint. Failing row contains (abc, 82.5, ola@x.no, Bench).')).toBe(
      'new row violates check constraint. Failing row contains (…)',
    );
    expect(sanitize('duplicate key value violates unique constraint "x" Key (id)=(w-123-u9) already exists')).toBe(
      'duplicate key value violates unique constraint "x" Key (id)=(…) already exists',
    );
    expect(sanitize('user 3fa85f64-5717-4562-b3fc-2c963f66afa6 not found')).toBe('user <id> not found');
    expect(sanitize('could not follow @ola.lofter')).toBe('could not follow @<bruker>');
    expect(sanitize('mail kari.nordmann@gmail.com failed')).toBe('mail <e-post> failed');
    expect(sanitize('weight 12500 is wrong')).toBe('weight <n> is wrong');
    expect(sanitize('at Foo (https://repgrade.app/app/assets/index-abc.js:1:23456)')).toBe(
      'at Foo (https://repgrade.app/app/assets/index-abc.js:1:23456)',
    );
    expect(sanitize('token eyJhbGciOi.eyJzdWIiOi.sig and sb_publishable_abc123')).toBe('token <nøkkel> and <nøkkel>');
  });

  it('ruter uten id-er og brukernavn', () => {
    expect(normalizeRoute('#/u/ola.lofter')).toBe('/u/:handle');
    expect(normalizeRoute('#/history/w-123-u9')).toBe('/history/:id');
    expect(normalizeRoute('#/routines/new')).toBe('/routines/new');
    expect(normalizeRoute('#/exercise/ex-benkpress')).toBe('/exercise/:id');
    expect(normalizeRoute('#/workout')).toBe('/workout');
    expect(normalizeRoute('')).toBe('/');
  });

  it('bare grov enhet og nettleser', () => {
    expect(
      platformOf(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',
        true,
      ),
    ).toBe('iOS Safari (app)');
    expect(platformOf('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36', false)).toBe(
      'Android Chrome',
    );
  });

  it('høyst 5 per økt, samme melding én gang, ingenting uten nett, nettverksfeil i synken ignoreres', () => {
    const calls: Record<string, string | null>[] = [];
    let online = true;
    const report = createReporter(
      (_fn, a) => (calls.push(a), Promise.resolve()),
      () => ({ route: '/', platform: 'iOS Safari', online, version: '1.4.0' }),
    );
    report(new Error('A'), 'render');
    report(new Error('A'), 'render');
    report(new TypeError('Failed to fetch'), 'sync');
    online = false;
    report(new Error('B'), 'error');
    online = true;
    for (const m of ['C', 'D', 'E', 'F', 'G', 'H']) report(m, 'promise');
    expect(calls.map((c) => c.message)).toEqual(['A', 'C', 'D', 'E', 'F']);
    expect(calls[0]).toMatchObject({ app_version: '1.4.0', source: 'render', route: '/', platform: 'iOS Safari' });
    expect(Object.keys(calls[0]).sort()).toEqual(['app_version', 'message', 'platform', 'route', 'source', 'stack']);
  });

  it('feil i rapporteringen gir aldri nye feil', () => {
    const report = createReporter(
      () => Promise.reject(new Error('nede')),
      () => ({ route: '/', platform: 'x', online: true, version: '1' }),
    );
    expect(() => report(new Error('X'), 'error')).not.toThrow();
    const throwing = createReporter(
      () => {
        throw new Error('kaster');
      },
      () => ({ route: '/', platform: 'x', online: true, version: '1' }),
    );
    expect(() => throwing(new Error('Y'), 'error')).not.toThrow();
  });
});
