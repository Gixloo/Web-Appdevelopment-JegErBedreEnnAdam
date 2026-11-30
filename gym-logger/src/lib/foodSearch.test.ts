import { describe, expect, it } from 'vitest';
import { forGrams, isBarcode, isValidGtin, loadMvt, offItem, searchMvt, searchOff, type MvtRow } from './foodSearch';

const rows: MvtRow[] = [
  ['1', 'Banankake', 'Cake, with banana', 309, 5.7, 45.6, 11.2, [['porsjon', 'portion', 80]]],
  ['2', 'Banan, rå', 'Banana, raw', 88, 1.1, 19.7, 0.2, [['stk', 'pcs', 120]]],
  ['3', 'Kyllingfilet, rå', 'Chicken breast, raw', 106, 23.4, 0, 1.5, []],
  ['4', 'Brød, grovt', 'Bread, coarse', 241, 9, 41, 3.5, [['skive', 'slice', 40]]],
];

describe('Matvaretabellen-søk', () => {
  it('ranks names that start with the query first, and needs every word', () => {
    expect(searchMvt('banan', rows, 20, false).map((f) => f.name)).toEqual(['Banan, rå', 'Banankake']);
    expect(searchMvt('kylling rå', rows, 20, false).map((f) => f.id)).toEqual(['3']);
    expect(searchMvt('  ', rows, 20, false)).toEqual([]);
  });

  it('finds Norwegian foods by English name and the other way round', () => {
    expect(searchMvt('chicken', rows, 20, false)[0].name).toBe('Kyllingfilet, rå');
    expect(searchMvt('brod', rows, 20, false)[0].name).toBe('Brød, grovt'); // uten ø
    const en = searchMvt('bread', rows, 20, true)[0];
    expect(en).toMatchObject({ name: 'Bread, coarse', portions: [{ label: 'slice', grams: 40 }] });
  });

  it('computes nutrition for an amount', () => {
    expect(forGrams({ kcal: 369, protein: 14.1, carbs: 57.2, fat: null }, 60)).toEqual({ kcal: 221, protein: 8.5, carbs: 34.3, fat: null });
  });

  it('bundles the real table with sane values', async () => {
    const all = await loadMvt();
    expect(all.length).toBeGreaterThan(1500);
    const egg = searchMvt('egg kokt', all, 5, false)[0];
    expect(egg.per100.kcal).toBeGreaterThan(100);
    expect(egg.per100.kcal).toBeLessThan(200);
    for (const r of all) {
      expect(r[3]).toBeGreaterThanOrEqual(0);
      expect(r[3]).toBeLessThan(1000);
    }
  });
});

describe('Open Food Facts', () => {
  it('maps products, falls back to kJ, and drops products without energy', () => {
    expect(
      offItem(
        {
          code: '1',
          product_name: 'Grandiosa',
          brands: ['xx:orkla'],
          serving_quantity: 300,
          nutriments: { 'energy-kcal_100g': 239, proteins_100g: 9 },
        },
        false,
      ),
    ).toMatchObject({
      source: 'off',
      name: 'Grandiosa',
      brand: 'Orkla',
      per100: { kcal: 239, protein: 9, fat: null },
      portions: [{ grams: 300 }],
    });
    expect(offItem({ code: '2', product_name: 'X', nutriments: { 'energy-kj_100g': 418.4 } }, false)?.per100.kcal).toBe(100);
    expect(offItem({ code: '3', product_name: 'Uten', nutriments: {} }, false)).toBeNull();
  });

  it('searches by text, or looks up a barcode', async () => {
    const calls: string[] = [];
    const fake = (async (url: string) => {
      calls.push(url);
      if (url.includes('/product/'))
        return new Response(
          JSON.stringify({ code: '7039010019804', product: { product_name: 'Grandiosa', nutriments: { 'energy-kcal_100g': 239 } } }),
        );
      return new Response(JSON.stringify({ hits: [{ code: '9', product_name: 'Skyr', nutriments: { 'energy-kcal_100g': 60 } }] }));
    }) as typeof fetch;
    expect((await searchOff('skyr vanilje', fake)).map((f) => f.name)).toEqual(['Skyr']);
    expect(calls[0]).toContain('search.openfoodfacts.org/search?q=skyr%20vanilje');
    expect(isBarcode('7039 0100 19804')).toBe(true);
    expect((await searchOff('7039010019804', fake))[0].name).toBe('Grandiosa');
    expect(calls[1]).toContain('world.openfoodfacts.org/api/v2/product/7039010019804.json');
  });
});

describe('strekkoder fra kameraet', () => {
  it('accepts real barcodes and rejects misreads', () => {
    expect(isValidGtin('7039010019804')).toBe(true); // Grandiosa (EAN-13)
    expect(isValidGtin('7038010009457')).toBe(true);
    expect(isValidGtin('96385074')).toBe(true); // EAN-8
    expect(isValidGtin('036000291452')).toBe(true); // UPC-A
    expect(isValidGtin('7039010019805')).toBe(false); // feil kontrollsiffer
    expect(isValidGtin('12345')).toBe(false);
    expect(isValidGtin('70390100198O4')).toBe(false);
  });
});
