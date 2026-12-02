import { describe, expect, it } from 'vitest';
import { RANKED, REP_STANDARDS, STANDARDS, scoreFromRatio } from './strength';
import fixture from '../../supabase/tests/fixtures/score-from-ratio.json';
import strengthTestSql from '../../supabase/tests/3_strength.sql?raw';
import migrationSql from '../../supabase/migrations/015_strength_integrity.sql?raw';
import repsSql from '../../supabase/migrations/025_bodyweight_reps.sql?raw';

// Serveren sjekker styrketallene med en kopi av formelen og løftlista (supabase/migrations/015_strength_integrity.sql).
// Disse testene sørger for at kopien er lik appen: samme tilfeller her, i SQL-testen og i fixture-fila.

const cases = fixture as [keyof typeof STANDARDS, number, number][];

describe('styrkeformelen på serveren er lik appen', () => {
  it('fixture-tilfellene stemmer med scoreFromRatio (kvinnestandardene, de rauseste)', () => {
    for (const [anchor, ratio, expected] of cases) {
      expect(Math.round(scoreFromRatio(ratio, STANDARDS[anchor].female) * 1000) / 1000).toBe(expected);
    }
  });

  it('SQL-testen sjekker de samme tilfellene', () => {
    const sql = strengthTestSql;
    for (const [anchor, ratio, expected] of cases) {
      expect(sql).toContain(`score_from_ratio(${ratio}, '{${STANDARDS[anchor].female.join(',')}}'), 3) = ${expected}`);
    }
  });

  it('løftlista i SQL er lik RANKED (kategori, faktor, kroppsvekt, maskin og standarder)', () => {
    // 015 la inn løftene; 025 la til kroppsvektløftene med standarder i reps (rep_anchors). Senere rader vinner.
    const row = /\('(ex-[^']+)', '(push|pull|legs)', ([\d.]+), (true|false), (true|false), '\{([^}]+)\}'(?:, '\{([^}]+)\}')?\)/g;
    const rows = [...migrationSql.matchAll(row), ...repsSql.matchAll(row)];
    const fromSql = Object.fromEntries(
      rows.map((r) => [
        r[1].replace(/^ex-/, ''),
        {
          category: r[2],
          factor: Number(r[3]),
          bw: r[4] === 'true',
          machine: r[5] === 'true',
          anchors: r[6].split(',').map(Number),
          reps: r[7] ? r[7].split(',').map(Number) : null,
        },
      ]),
    );
    const fromApp = Object.fromEntries(
      Object.entries(RANKED).map(([slug, r]) => [
        slug,
        {
          category: STANDARDS[r.anchor].category,
          factor: r.factor,
          bw: r.load === 'bw',
          machine: !!r.machine,
          anchors: [...STANDARDS[r.anchor].female],
          reps: r.load === 'bw' ? [...REP_STANDARDS[r.anchor as keyof typeof REP_STANDARDS].female] : null,
        },
      ]),
    );
    expect(fromSql).toEqual(fromApp);
  });

  it('kroppsvektreps i SQL bruker samme formel som appen', () => {
    expect(repsSql).toContain('1 + 30 * ((bw + greatest(coalesce(w, 0), 0)) / bw * (1 + (reps - 1) / 30) / factor - 1)');
  });
});
