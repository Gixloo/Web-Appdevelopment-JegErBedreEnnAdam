import { describe, expect, it } from 'vitest';
import { normalizeRemote, remoteWins } from './merge';

const local = (updated_at: string, dirty: 0 | 1) => ({ id: 'a', updated_at, deleted: 0 as const, dirty });

describe('remoteWins', () => {
  it('ny rad fra skyen legges inn', () => expect(remoteWins(undefined, { updated_at: '2026-01-01T00:00:00.000Z' })).toBe(true));
  it('lokal rad uten endringer erstattes', () =>
    expect(remoteWins(local('2026-02-01T00:00:00.000Z', 0), { updated_at: '2026-01-01T00:00:00.000Z' })).toBe(true));
  it('nyere lokal endring beholdes', () =>
    expect(remoteWins(local('2026-02-01T00:00:00.000Z', 1), { updated_at: '2026-01-01T00:00:00.000Z' })).toBe(false));
  it('nyere endring i skyen vinner', () =>
    expect(remoteWins(local('2026-01-01T00:00:00.000Z', 1), { updated_at: '2026-02-01T00:00:00.000Z' })).toBe(true));
});

describe('normalizeRemote', () => {
  it('fjerner serverfelt og normaliserer tider', () => {
    const r = normalizeRemote({ id: 'x', user_id: 'u', server_updated_at: 'z', updated_at: '2026-01-01T10:00:00.5+00:00', ended_at: null });
    expect(r).toEqual({ id: 'x', updated_at: '2026-01-01T10:00:00.500Z', ended_at: null });
  });
});

describe('klokker som går feil', () => {
  const now = Date.parse('2026-11-29T12:00:00.000Z');
  it('tider mer enn 5 minutter fram kappes til nå + 5 min', async () => {
    const { clampFuture } = await import('./merge');
    expect(clampFuture('2027-06-01T00:00:00.000Z', now)).toBe('2026-11-29T12:05:00.000Z');
    expect(clampFuture('2026-11-29T12:04:00.000Z', now)).toBe('2026-11-29T12:04:00.000Z');
    expect(clampFuture('2026-11-28T09:00:00.000Z', now)).toBe('2026-11-28T09:00:00.000Z');
    expect(clampFuture('ikke en tid', now)).toBe('ikke en tid');
  });

  it('en endring fra en telefon med klokka et år fram vinner ikke over en nyere endring', async () => {
    const { clampFuture } = await import('./merge');
    // Telefon A (klokka et år fram) endret raden. Serveren og A sin sending kapper tiden til nå + 5 min.
    const fromA = { updated_at: clampFuture('2027-11-29T12:00:00.000Z', now) };
    // Telefon B (riktig klokke) endret samme rad 10 minutter senere, før den har hentet A sin endring.
    const later = local(new Date(now + 10 * 60 * 1000).toISOString(), 1);
    expect(remoteWins(later, fromA)).toBe(false);
    // Uten kapping ville A vunnet
    expect(remoteWins(later, { updated_at: '2027-11-29T12:00:00.000Z' })).toBe(true);
  });
});
