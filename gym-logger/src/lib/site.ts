// Adressen appen bor på. Fra 1.4: eget domene. Den gamle github.io-adressen sender videre hit.
export const SITE_DOMAIN = 'repgrade.app';
export const APP_URL = `https://${SITE_DOMAIN}/app/`;

/** Vertsnavnet appen kjører på. Testene kan late som de er et annet sted (localStorage «repgrade-test-host»). */
export function siteHost(): string {
  try {
    const fake = localStorage.getItem('repgrade-test-host');
    if (fake) return fake;
  } catch {
    /* ingen lagring */
  }
  return typeof location === 'undefined' ? '' : location.hostname;
}

export const onNewDomain = () => siteHost() === SITE_DOMAIN || siteHost() === `www.${SITE_DOMAIN}`;
export const onOldDomain = () => siteHost().endsWith('.github.io');
