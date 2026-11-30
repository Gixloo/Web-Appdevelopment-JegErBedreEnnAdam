import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSearchParams } from 'react-router-dom';
import { db } from '../../db/dexie';
import { MEALS, deleteFood, foodForDay, restore, suggestedGoal, totals } from '../../db/repo';
import type { FoodEntry } from '../../db/types';
import { Button, IconButton, Page, Sheet, inputClass } from '../../components/ui';
import { undoToast } from '../../components/toast';
import { setSetting, useSetting } from '../../lib/settings';
import { dateLong, num, parseNum, toDateInput } from '../../lib/format';
import { t } from '../../i18n';
import { DaySummary } from './DaySummary';
import { FoodForm, mealName } from './FoodForm';

/** «2026-11-30» ± dager, i lokal tid. */
export function shiftDay(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return toDateInput(new Date(y, m - 1, d + days));
}

/**
 * Kaloridagboka: én dag om gangen, med summen mot målet og matvarene gruppert etter måltid.
 * The calorie diary: one day at a time, totals against the goal and foods grouped by meal.
 */
export function FoodPage() {
  const today = toDateInput(new Date());
  const [params, setParams] = useSearchParams();
  const date = params.get('d') ?? today;
  const setDate = (d: string) => setParams(d === today ? {} : { d }, { replace: true });
  const goal = useSetting('foodGoal');
  const entries = useLiveQuery(() => foodForDay(date), [date], []);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<FoodEntry | null>(null);
  const [goalOpen, setGoalOpen] = useState(false);
  const sum = totals(entries);
  const label =
    date === today ? t('I dag', 'Today') : date === shiftDay(today, -1) ? t('I går', 'Yesterday') : dateLong(`${date}T12:00:00`);

  const remove = async (f: FoodEntry) => {
    setEditing(null);
    const removed = await deleteFood(f.id);
    undoToast(t(`${f.name} er slettet`, `${f.name} deleted`), () => restore(removed));
  };

  return (
    <Page
      title={t('Kalorier', 'Calories')}
      back
      actions={<IconButton icon="target" label={t('Mål for kalorier', 'Calorie goal')} onClick={() => setGoalOpen(true)} />}
    >
      <div className="mb-3 flex items-center justify-between">
        <IconButton icon="back" label={t('Forrige dag', 'Previous day')} onClick={() => setDate(shiftDay(date, -1))} />
        <span className="font-semibold first-letter:uppercase" aria-live="polite">
          {label}
        </span>
        <IconButton
          icon="chevron"
          label={t('Neste dag', 'Next day')}
          disabled={date >= today}
          className="disabled:opacity-25"
          onClick={() => setDate(shiftDay(date, 1))}
        />
      </div>

      <section className="home-block mb-4">
        <DaySummary sum={sum} goal={goal} />
        {!goal && (
          <button type="button" className="mt-2 text-sm text-accent underline" onClick={() => setGoalOpen(true)}>
            {t('Sett et mål for dagen', 'Set a daily goal')}
          </button>
        )}
      </section>

      <Button full icon="plus" onClick={() => setAdding(true)}>
        {t('Legg til mat', 'Add food')}
      </Button>

      {entries.length === 0 && (
        <p className="mt-6 text-center text-sm text-muted">{t('Ingenting logget denne dagen ennå.', 'Nothing logged this day yet.')}</p>
      )}

      {MEALS.map((m) => {
        const list = entries.filter((e) => e.meal === m);
        if (!list.length) return null;
        return (
          <section key={m} className="mt-5" aria-label={mealName(m)}>
            <div className="flex items-baseline justify-between border-b border-line pb-1">
              <h2 className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">{mealName(m)}</h2>
              <span className="font-num text-sm text-pencil">{num(totals(list).kcal, 0)} kcal</span>
            </div>
            <ul>
              {list.map((f) => (
                <li key={f.id} className="border-b border-line/60">
                  <button
                    type="button"
                    onClick={() => setEditing(f)}
                    className="flex min-h-12 w-full items-center gap-3 py-2 text-left active:bg-raised"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{f.name}</span>
                      {(f.protein ?? f.carbs ?? f.fat) !== null && (
                        <span className="font-num block text-xs text-pencil">
                          {[
                            f.protein !== null && `P ${num(f.protein, 0)}`,
                            f.carbs !== null && `K ${num(f.carbs, 0)}`,
                            f.fat !== null && `F ${num(f.fat, 0)}`,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      )}
                    </span>
                    <span className="font-num shrink-0">{num(f.kcal, 0)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <Sheet open={adding} onClose={() => setAdding(false)} title={t('Legg til mat', 'Add food')}>
        <FoodForm date={date} onDone={() => setAdding(false)} />
      </Sheet>
      <Sheet open={!!editing} onClose={() => setEditing(null)} title={t('Endre', 'Edit')}>
        {editing && (
          <>
            <FoodForm key={editing.id} date={editing.date} entry={editing} onDone={() => setEditing(null)} />
            <Button variant="danger" full icon="trash" className="mt-2" onClick={() => void remove(editing)}>
              {t('Slett', 'Delete')}
            </Button>
          </>
        )}
      </Sheet>
      <GoalSheet open={goalOpen} onClose={() => setGoalOpen(false)} />
    </Page>
  );
}

/** Mål for kalorier og protein, med et forslag ut fra siste kroppsvekt. */
function GoalSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const goal = useSetting('foodGoal');
  const weight = useLiveQuery(async () => {
    const bw = (await db.bodyweights.toArray()).filter((b) => !b.deleted).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    if (bw) return bw.weight_kg;
    const p = (await db.profiles.toArray())[0];
    return p?.bodyweight_kg ?? null;
  }, []);
  const suggestion = suggestedGoal(weight);
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setKcal(goal ? String(goal.kcal) : '');
      setProtein(goal?.protein ? String(goal.protein) : '');
    }
  }
  const k = parseNum(kcal);
  const save = async () => {
    const p = parseNum(protein);
    await setSetting(
      'foodGoal',
      k > 0 ? { kcal: Math.round(Math.min(k, 20000)), protein: p > 0 ? Math.round(Math.min(p, 2000)) : null } : null,
    );
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={t('Mål per dag', 'Daily goal')}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-sm text-muted">kcal</span>
            <input className={`${inputClass} font-num`} inputMode="numeric" value={kcal} onChange={(e) => setKcal(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm text-muted">{t('Protein (g)', 'Protein (g)')}</span>
            <input className={`${inputClass} font-num`} inputMode="numeric" value={protein} onChange={(e) => setProtein(e.target.value)} />
          </label>
        </div>
        {suggestion && (
          <button
            type="button"
            className="text-left text-sm text-muted"
            onClick={() => {
              setKcal(String(suggestion.kcal));
              setProtein(String(suggestion.protein));
            }}
          >
            {t(
              `Forslag ut fra ${num(weight!, 1)} kg: ${num(suggestion.kcal, 0)} kcal (grovt anslag for å holde vekten) og ${suggestion.protein} g protein. `,
              `Suggestion from ${num(weight!, 1)} kg: ${num(suggestion.kcal, 0)} kcal (a rough estimate to maintain weight) and ${suggestion.protein} g protein. `,
            )}
            <span className="text-accent underline">{t('Bruk forslaget', 'Use suggestion')}</span>
          </button>
        )}
        <p className="text-xs text-faint">
          {t(
            'Spis mer enn målet for å bygge, mindre for å gå ned. Dette er ikke medisinske råd.',
            'Eat above the goal to build, below to lose. This is not medical advice.',
          )}
        </p>
        <Button type="submit" full>
          {kcal.trim() && k > 0 ? t('Lagre mål', 'Save goal') : t('Fjern mål', 'Remove goal')}
        </Button>
      </form>
    </Sheet>
  );
}
