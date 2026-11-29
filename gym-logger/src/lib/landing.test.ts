// Landingssiden lages på to språk fra én mal (scripts/landing.mjs, landing/index.html).
import { describe, expect, it } from 'vitest';
import template from '../../landing/index.html?raw';
import { keepLanguage, LANDING_PAGES, renderLanding } from '../../scripts/landing.mjs';

const SITE = 'https://repgrade.app/';
const page = (lang: 'nb' | 'en') =>
  renderLanding(
    template,
    LANDING_PAGES.find((p) => p.lang === lang)!,
    SITE,
    '/',
  );

describe('landingsside per språk', () => {
  it('beholder bare sitt eget språk', () => {
    expect(
      keepLanguage(
        '<p><span data-nb>Hei</span><span data-en>Hi</span></p><img data-en src="en.webp" /><img data-nb src="nb.webp" />',
        'nb',
      ),
    ).toBe('<p>Hei</p><img src="nb.webp" />');
    expect(() => keepLanguage('<span data-nb>a <span>b</span></span>', 'nb')).toThrow(/Nestet/);
    expect(() => keepLanguage('<div data-nb>a</div>', 'nb')).toThrow(/Uventet/);
  });

  for (const lang of ['nb', 'en'] as const) {
    it(`${lang}: egen tittel, beskrivelse, lang, canonical, hreflang og JSON-LD`, () => {
      const html = page(lang);
      const p = LANDING_PAGES.find((x) => x.lang === lang)!;
      expect(html).toContain(`<html lang="${lang}">`);
      expect(html).toContain(`<title>${p.title}</title>`);
      expect(html).toContain(`<link rel="canonical" href="${SITE}${p.dir}" />`);
      expect(html).toContain(`<link rel="alternate" hreflang="nb" href="${SITE}" />`);
      expect(html).toContain(`<link rel="alternate" hreflang="en" href="${SITE}en/" />`);
      expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${SITE}" />`);
      const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
      expect(ld).toMatchObject({ inLanguage: lang, url: `${SITE}${p.dir}`, description: p.jsonDescription });
      expect(html).not.toMatch(/%[A-Z_]+%/);
      expect(html).not.toMatch(/data-(nb|en)\b/);
      // Alle lenker til appen og filer går fra roten, så de virker også fra /en/
      expect(html).not.toMatch(/(href|src)="(app|fonts)\//);
    });
  }

  it('teksten er bare på ett språk', () => {
    expect(page('nb')).toContain('Se hvor sterk du faktisk er');
    expect(page('nb')).not.toContain('See how strong you really are');
    expect(page('en')).toContain('See how strong you really are');
    expect(page('en')).not.toContain('Se hvor sterk du faktisk er');
  });

  it('språkvelgeren er lenker, med gjeldende side markert', () => {
    expect(page('en')).toMatch(/<a href="\/en\/" hreflang="en" lang="en" data-set-lang="en" aria-current="page">EN<\/a>/);
    expect(page('en')).toMatch(/<a href="\/" hreflang="nb" lang="nb" data-set-lang="nb">NO<\/a>/);
  });
});
