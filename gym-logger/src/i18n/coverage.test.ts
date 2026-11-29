// Sjekker at hver t('norsk', 'English') i appen har tekst på begge språk (ingen tomme eller bare mellomrom).
// Checks that every t('nb', 'en') call in the app has text in both languages.
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const sources = import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** Tomme språkargumenter i en fil: «fil:linje» per funn. */
export function emptyTranslations(file: string, code: string): string[] {
  const src = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found: string[] = [];
  const blank = (a: ts.Expression | undefined) =>
    !a || ((ts.isStringLiteral(a) || ts.isNoSubstitutionTemplateLiteral(a)) && a.text.trim() === '');
  const visit = (n: ts.Node): void => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 't') {
      const [nb, en] = n.arguments;
      // t(...par) sjekkes av typene (par er [string, string]).
      if (n.arguments.some(ts.isSpreadElement)) {
        ts.forEachChild(n, visit);
        return;
      }
      if (blank(nb) || blank(en)) found.push(`${file}:${src.getLineAndCharacterOfPosition(n.getStart()).line + 1}`);
    }
    ts.forEachChild(n, visit);
  };
  visit(src);
  return found;
}

describe('oversettelser', () => {
  it('finner tomme språk (selvtest)', () => {
    expect(emptyTranslations('a.tsx', `t('Hei', ''); t('', 'Hi'); t('Hei', \`  \`); t('Hei', 'Hi'); x.t('a', ''); t(...par);`)).toEqual([
      'a.tsx:1',
      'a.tsx:1',
      'a.tsx:1',
    ]);
    expect(emptyTranslations('b.ts', `t('Hei')`)).toEqual(['b.ts:1']);
  });

  it('leser kildefilene', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50);
  });

  it('alle t()-kall har tekst på både norsk og engelsk', () => {
    const found = Object.entries(sources).flatMap(([f, code]) => emptyTranslations(f, code));
    expect(found).toEqual([]);
  });
});
