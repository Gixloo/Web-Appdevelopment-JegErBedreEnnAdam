// Lager én landingsside per språk fra malen landing/index.html. Brukes av build-site.mjs (og testes i
// src/lib/landing.test.ts). Builds one landing page per language from a single bilingual template.

export const LANDING_PAGES = [
  {
    lang: 'nb',
    dir: '',
    ogLocale: 'nb_NO',
    title: 'RepGrade – gratis treningsdagbok som måler styrken din',
    description:
      'RepGrade er en gratis treningsdagbok for styrketrening. Logg sets, få et styrkenivå basert på ekte løft, og behold kontrollen over dine egne data. Ingen reklame, data lagret i EU.',
    ogDescription: 'Logg sets, se hvor sterk du er i ekte løft, og behold kontrollen over dataene dine. Gratis og uten reklame.',
    jsonDescription:
      'Treningsdagbok for styrketrening: logg sets, se forrige økt, følg styrken over tid, se 3D-demoer av de store løftene, og bruk en valgfri kaloridagbok.',
    navLabel: 'Hovedmeny',
    // Hintet vises på den norske siden for dem som vil ha engelsk
    otherHint: 'This page is also in English →',
  },
  {
    lang: 'en',
    dir: 'en/',
    ogLocale: 'en_GB',
    title: 'RepGrade – the free training log that measures your strength',
    description:
      'RepGrade is a free training log for strength training. Log your sets, get a strength level based on real lifts, and stay in control of your own data. No ads, data stored in the EU.',
    ogDescription: 'Log your sets, see how strong you are in real lifts, and stay in control of your data. Free and ad-free.',
    jsonDescription:
      'Training log for strength training: log sets, see your last session, follow your strength over time, view 3D demos of the big lifts and use an optional calorie diary.',
    navLabel: 'Main menu',
    otherHint: 'Denne siden finnes også på norsk →',
  },
];

const escapeAttr = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** Fjerner det andre språket og pakker ut sitt eget. Kaster feil om malen har noe skriptet ikke forstår. */
export function keepLanguage(html, lang) {
  const other = lang === 'nb' ? 'en' : 'nb';
  const spans = (l) => new RegExp(`<span data-${l}>([\\s\\S]*?)</span>`, 'g');
  for (const l of [lang, other]) {
    for (const m of html.matchAll(spans(l))) {
      if (m[1].includes('<span')) throw new Error(`Nestet <span> i <span data-${l}>: ${m[1].slice(0, 80)}`);
    }
  }
  let out = html
    .replace(spans(other), '')
    .replace(spans(lang), '$1')
    .replace(new RegExp(`<img data-${other} [^>]*>\\s*`, 'g'), '')
    .replace(new RegExp(`<img data-${lang} `, 'g'), '<img ');
  const left = out.match(/data-(nb|en)\b/);
  if (left) throw new Error(`Uventet data-${left[1]} igjen i landingssiden (bruk <span data-nb>/<span data-en> eller <img data-…>)`);
  return out;
}

export function renderLanding(template, page, siteUrl, siteBase) {
  const other = LANDING_PAGES.find((p) => p.lang !== page.lang);
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'RepGrade',
    url: `${siteUrl}${page.dir}`,
    applicationCategory: 'HealthApplication',
    operatingSystem: 'iOS, Android, Web',
    inLanguage: page.lang,
    description: page.jsonDescription,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'NOK' },
  });
  const values = {
    LANG: page.lang,
    TITLE: escapeAttr(page.title),
    DESCRIPTION: escapeAttr(page.description),
    OG_DESCRIPTION: escapeAttr(page.ogDescription),
    OG_LOCALE: page.ogLocale,
    OG_LOCALE_ALT: other.ogLocale,
    PAGE_URL: `${siteUrl}${page.dir}`,
    SITE_URL: siteUrl,
    BASE: siteBase,
    HOME: `${siteBase}${page.dir}`,
    NAV_LABEL: page.navLabel,
    JSONLD: jsonLd.replaceAll('<', '\\u003c'),
    CURRENT_NB: page.lang === 'nb' ? ' aria-current="page"' : '',
    CURRENT_EN: page.lang === 'en' ? ' aria-current="page"' : '',
    OTHER_URL: `${siteBase}${other.dir}`,
    OTHER_LANG: other.lang,
    OTHER_HINT: page.otherHint,
  };
  // Språkattributtene på språkvelgeren (data-set-lang) er ikke tekst og skal stå
  const html = keepLanguage(template.replaceAll('data-set-lang=', 'data-setlang='), page.lang).replaceAll(
    'data-setlang=',
    'data-set-lang=',
  );
  const filled = html.replace(/%([A-Z_]+)%/g, (all, key) => {
    if (!(key in values)) throw new Error(`Ukjent plassholder ${all} i landingssiden`);
    return values[key];
  });
  return filled;
}
