// Lager src/data/matvaretabellen.json: en kompakt kopi av Matvaretabellen (Mattilsynet) til kaloridagboka.
// Matvaretabellen oppdateres om høsten; kjør skriptet på nytt da:
//   NODE_USE_ENV_PROXY=1 node scripts/make-foods.mjs   (NODE_USE_ENV_PROXY bare bak en proxy)
// Kilde: https://www.matvaretabellen.no/api/ (Matvaretabellen ber om å bli oppgitt som kilde, se FoodSearch).
//
// Format per matvare (verdier per 100 g spiselig vare):
//   [id, navn (nb), navn (en), kcal, protein, karbo, fett, [[porsjon nb, porsjon en, gram], ...]]
import { writeFile } from 'node:fs/promises';

const get = async (lang) => {
  const res = await fetch(`https://www.matvaretabellen.no/api/${lang}/foods.json`);
  if (!res.ok) throw new Error(`${lang}: ${res.status}`);
  return (await res.json()).foods;
};
const [nb, en] = await Promise.all([get('nb'), get('en')]);
const byId = new Map(en.map((f) => [f.foodId, f]));
const r1 = (n) => (typeof n === 'number' ? Math.round(n * 10) / 10 : 0);
const nutrient = (f, id) => r1(f.constituents.find((c) => c.nutrientId === id)?.quantity);

const out = nb
  .filter((f) => typeof f.calories?.quantity === 'number')
  .map((f) => {
    const e = byId.get(f.foodId);
    const portions = (f.portions ?? [])
      .filter((p) => p.unit === 'g' && p.quantity > 0)
      .map((p) => [p.portionName, e?.portions?.find((x) => x.id === p.id)?.portionName ?? p.portionName, r1(p.quantity)]);
    return [
      f.foodId,
      f.foodName,
      e?.foodName ?? f.foodName,
      Math.round(f.calories.quantity),
      nutrient(f, 'Protein'),
      nutrient(f, 'Karbo'),
      nutrient(f, 'Fett'),
      portions,
    ];
  })
  .sort((a, b) => a[1].localeCompare(b[1], 'nb'));

await writeFile(
  'src/data/matvaretabellen.json',
  JSON.stringify({
    source: 'Matvaretabellen (Mattilsynet), matvaretabellen.no',
    fetched: new Date().toISOString().slice(0, 10),
    foods: out,
  }) + '\n',
);
console.log(`${out.length} matvarer skrevet til src/data/matvaretabellen.json`);
