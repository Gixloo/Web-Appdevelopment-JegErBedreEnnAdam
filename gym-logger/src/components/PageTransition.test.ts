import { describe, expect, it } from 'vitest';
import { navDirection, scrollTarget } from './PageTransition';

describe('sideoverganger', () => {
  it('fanene tones, nye sider glir fram, tilbake glir tilbake', () => {
    expect(navDirection('/', '/history', 'PUSH', 0, 1)).toBe('fade');
    expect(navDirection('/progress', '/exercise/ex-kneboy', 'PUSH', 1, 2)).toBe('forward');
    expect(navDirection('/exercise/ex-kneboy', '/progress', 'POP', 2, 1)).toBe('back');
    expect(navDirection('/progress', '/exercise/ex-kneboy', 'POP', 1, 2)).toBe('forward');
    expect(navDirection('/workout', '/summary/x', 'REPLACE', 3, 3)).toBe('fade');
  });
});

describe('rulleplass / scroll restoration', () => {
  const at = (path: string, search = '') => ({ path, search });
  it('tilbake kommer dit du var, ny side starter øverst', () => {
    expect(scrollTarget(at('/history/w1'), at('/history'), 'POP', 1800, undefined)).toEqual({ y: 1800 });
    expect(scrollTarget(at('/history'), at('/history/w1'), 'PUSH', undefined, undefined)).toEqual({ y: 0 });
    expect(scrollTarget(at('/history/w1'), at('/history'), 'POP', undefined, 300)).toEqual({ y: 0 });
  });
  it('fanene husker plassen sin, og nytt trykk på samme fane ruller til toppen', () => {
    expect(scrollTarget(at('/'), at('/history'), 'PUSH', undefined, 640)).toEqual({ y: 640 });
    expect(scrollTarget(at('/history'), at('/history'), 'REPLACE', undefined, 640)).toEqual({ y: 0, smooth: true });
  });
  it('filtre i adressen flytter ikke siden', () => {
    expect(scrollTarget(at('/progress'), at('/progress', '?vis=hoved'), 'REPLACE', undefined, 0)).toBeNull();
  });
});
