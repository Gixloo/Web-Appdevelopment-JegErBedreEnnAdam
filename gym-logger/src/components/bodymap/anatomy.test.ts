import { describe, expect, it } from 'vitest';
import { BACK, BODY, FRONT, mirrorPath, pathNumbers, sym } from './anatomy';
import { MUSCLE_GROUPS } from '../../db/types';

describe('kroppskart', () => {
  it('alle muskelgrupper unntatt kondisjon og sport har minst én del', () => {
    const groups = new Set([...FRONT, ...BACK].map((p) => p[0]));
    for (const g of MUSCLE_GROUPS.filter((g) => g !== 'Kondisjon' && g !== 'Sport' && g !== 'Annet')) expect(groups.has(g), g).toBe(true);
  });

  it('alle stier er gyldige, lukket og innenfor tegneflaten', () => {
    for (const [, name, d] of [...FRONT, ...BACK, [null, 'body', BODY] as const]) {
      expect(d, name).toMatch(/^M/);
      expect(d.trim(), name).toMatch(/Z$/);
      const n = pathNumbers(d);
      expect(n.length % 2, name).toBe(0);
      n.forEach((v, i) => {
        expect(v, name).toBeGreaterThanOrEqual(0);
        expect(v, name).toBeLessThanOrEqual(i % 2 ? 206 : 100);
      });
    }
  });

  it('figuren er symmetrisk: hver muskel på venstre side har et speilbilde', () => {
    expect(pathNumbers(mirrorPath('M10 5 C20 6 30 7 40 8 Z'))).toEqual([90, 5, 80, 6, 70, 7, 60, 8]);
    expect(pathNumbers(sym('M50 0 C40 0 40 10 50 10'))).toEqual([50, 0, 40, 0, 40, 10, 50, 10, 60, 10, 60, 0, 50, 0]);
    for (const parts of [FRONT, BACK]) {
      const names = parts.map((p) => p[1]).filter((n) => n !== 'head');
      for (const n of new Set(names)) expect(names.filter((x) => x === n).length % 2, n).toBe(0);
    }
  });
});
