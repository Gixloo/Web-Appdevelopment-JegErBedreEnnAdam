// Typer for scripts/landing.mjs (brukt av src/lib/landing.test.ts).
export interface LandingPage {
  lang: 'nb' | 'en';
  dir: string;
  ogLocale: string;
  title: string;
  description: string;
  ogDescription: string;
  jsonDescription: string;
  navLabel: string;
  otherHint: string;
}
export const LANDING_PAGES: LandingPage[];
export function keepLanguage(html: string, lang: 'nb' | 'en'): string;
export function renderLanding(template: string, page: LandingPage, siteUrl: string, siteBase: string): string;
