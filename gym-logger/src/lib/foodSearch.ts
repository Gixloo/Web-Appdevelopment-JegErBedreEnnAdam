// Søk etter matvarer til kaloridagboka.
//
// - Matvaretabellen (Mattilsynet): ~2100 vanlige matvarer, lagret i appen (src/data/matvaretabellen.json,
//   lages med scripts/make-foods.mjs). Søket skjer på telefonen; ingenting sendes noe sted.
// - Open Food Facts: ferdigvarer og strekkoder fra en åpen database på nett. Brukes bare når brukeren trykker
//   «Søk i Open Food Facts». Da sendes søketeksten (ikke noe annet) til openfoodfacts.org.
//
// Food search: Matvaretabellen is bundled and searched on the device; Open Food Facts is an online lookup
// only on request, and only the search text is sent.

import { getLang } from '../i18n';

export interface Per100 {
  kcal: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
}

export interface FoodItem {
  source: 'mvt' | 'off';
  id: string;
  name: string;
  /** Merke (Open Food Facts). */
  brand?: string;
  per100: Per100;
  portions: { label: string; grams: number }[];
}

/** [id, navn nb, navn en, kcal, protein, karbo, fett, [[porsjon nb, porsjon en, gram]]] per 100 g. */
export type MvtRow = [string, string, string, number, number, number, number, [string, string, number][]];

const norm = (s: string) =>
  s
    .toLowerCase()
    // ø og æ deles ikke opp av NFKD: «brod» skal finne «Brød».
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export function mvtItem(r: MvtRow, en = getLang() === 'en'): FoodItem {
  return {
    source: 'mvt',
    id: r[0],
    name: en ? r[2] : r[1],
    per100: { kcal: r[3], protein: r[4], carbs: r[5], fat: r[6] },
    portions: r[7].map(([nb, e, grams]) => ({ label: en ? e : nb, grams })),
  };
}

/**
 * Søk i Matvaretabellen: alle ordene må finnes i navnet (norsk eller engelsk). Navn som begynner med søket
 * kommer først, så treff på starten av et ord, så korte navn («Banan, rå» før «Banankake med …»).
 */
export function searchMvt(query: string, rows: MvtRow[], limit = 20, en = getLang() === 'en'): FoodItem[] {
  const q = norm(query);
  if (!q) return [];
  const words = q.split(' ');
  const scored: [number, MvtRow][] = [];
  for (const r of rows) {
    const name = norm(en ? r[2] : r[1]);
    const other = norm(en ? r[1] : r[2]);
    const hay = `${name} ${other}`;
    if (!words.every((w) => hay.includes(w))) continue;
    let score = name.length / 100;
    if (name.startsWith(q)) score -= 3;
    else if (words.every((w) => ` ${name}`.includes(` ${w}`))) score -= 2;
    else if (!words.every((w) => name.includes(w))) score += 1; // bare treff på det andre språket
    scored.push([score, r]);
  }
  return scored
    .sort((a, b) => a[0] - b[0])
    .slice(0, limit)
    .map(([, r]) => mvtItem(r, en));
}

let mvt: Promise<MvtRow[]> | null = null;
/** Matvaretabellen lastes først når kaloridagboka brukes (egen fil, ~70 kB komprimert). */
export function loadMvt(): Promise<MvtRow[]> {
  mvt ??= import('../data/matvaretabellen.json').then((m) => (m.default as unknown as { foods: MvtRow[] }).foods);
  return mvt;
}

/** Næring for en mengde i gram, avrundet som i dagboka. */
export function forGrams(p: Per100, grams: number) {
  const f = grams / 100;
  const r = (v: number | null) => (v === null ? null : Math.round(v * f * 10) / 10);
  return { kcal: Math.round(p.kcal * f), protein: r(p.protein), carbs: r(p.carbs), fat: r(p.fat) };
}

// ---------- Open Food Facts ----------

const OFF_SEARCH = 'https://search.openfoodfacts.org/search';
const OFF_PRODUCT = 'https://world.openfoodfacts.org/api/v2/product/';
const FIELDS = 'code,product_name,product_name_nb,product_name_no,product_name_en,brands,nutriments,serving_quantity';

interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_nb?: string;
  product_name_no?: string;
  product_name_en?: string;
  brands?: string[] | string;
  serving_quantity?: number | string;
  nutriments?: Record<string, number | string | undefined>;
}

const numOr = (v: unknown): number | null => {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : null;
};

/** Gjør et produkt fra Open Food Facts om til en matvare. Uten kalorier per 100 g: null. */
export function offItem(p: OffProduct, en = getLang() === 'en'): FoodItem | null {
  const n = p.nutriments ?? {};
  const kcal = numOr(n['energy-kcal_100g']) ?? (numOr(n['energy-kj_100g']) !== null ? numOr(n['energy-kj_100g'])! / 4.184 : null);
  const name = (en ? p.product_name_en : (p.product_name_nb ?? p.product_name_no)) || p.product_name;
  if (kcal === null || !name?.trim() || !p.code) return null;
  const brands = (Array.isArray(p.brands) ? p.brands : (p.brands ?? '').split(','))
    .map((b) => b.replace(/^\w\w:/, '').trim())
    .filter(Boolean);
  const serving = numOr(p.serving_quantity);
  return {
    source: 'off',
    id: p.code,
    name: name.trim(),
    brand: brands[0] ? brands[0][0].toUpperCase() + brands[0].slice(1) : undefined,
    per100: { kcal: Math.round(kcal), protein: numOr(n.proteins_100g), carbs: numOr(n.carbohydrates_100g), fat: numOr(n.fat_100g) },
    portions: serving && serving > 0 && serving < 5000 ? [{ label: en ? 'serving' : 'porsjon', grams: serving }] : [],
  };
}

export const isBarcode = (q: string) => /^\d{8,14}$/.test(q.replace(/\s/g, ''));

/**
 * Gyldig strekkode (EAN-8, UPC-A, EAN-13, GTIN-14): riktig lengde og kontrollsiffer. Brukes på kameraskanning,
 * så en feillest kode ikke slås opp. Valid barcode with a correct check digit.
 */
export function isValidGtin(code: string): boolean {
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** Søk i Open Food Facts (navn, merke eller strekkode). Kaster ved nettverksfeil. */
export async function searchOff(query: string, fetcher: typeof fetch = fetch): Promise<FoodItem[]> {
  const q = query.trim();
  if (!q) return [];
  if (isBarcode(q)) {
    const res = await fetcher(`${OFF_PRODUCT}${q.replace(/\s/g, '')}.json?fields=${FIELDS}`);
    if (res.status === 404) return [];
    if (!res.ok) throw new Error(`Open Food Facts: ${res.status}`);
    const body = (await res.json()) as { status?: number; code?: string; product?: OffProduct };
    const item = body.product ? offItem({ ...body.product, code: body.code ?? q }) : null;
    return item ? [item] : [];
  }
  const url = `${OFF_SEARCH}?q=${encodeURIComponent(q)}&page_size=25&fields=${FIELDS}`;
  const res = await fetcher(url);
  if (!res.ok) throw new Error(`Open Food Facts: ${res.status}`);
  const body = (await res.json()) as { hits?: OffProduct[] };
  return (body.hits ?? []).map((p) => offItem(p)).filter((x): x is FoodItem => !!x);
}
