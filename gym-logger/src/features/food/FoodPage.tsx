import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSearchParams } from 'react-router-dom';
import { MEALS, deleteFood, foodForDay, restore, totals } from '../../db/repo';
import type { FoodEntry } from '../../db/types';
import { Button, IconButton, Page, Sheet } from '../../components/ui';
import { undoToast } from '../../components/toast';
import { useSetting } from '../../lib/settings';
import { dateLong, num, toDateInput } from '../../lib/format';
import { t } from '../../i18n';
import { DaySummary } from './DaySummary';
import { GoalSheet, aimName } from './GoalSheet';
import { useFoodGoal } from './goal';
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
  const goal = useFoodGoal();
  const saved = useSetting('foodGoal');
  const entries = useLiveQuery(() => foodForDay(date), [date], []);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<FoodEntry | null>(null);
  // ?setup=1 (etter «Ja» til kalorier) åpner målet med en gang. Opens the goal sheet right after opting in.
  const [goalOpen, setGoalOpen] = useState(params.get('setup') === '1');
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
        {goal?.smart && saved?.smart && (
          <p className="mt-2 text-xs text-pencil">
            {t('Smart mål', 'Smart goal')}: {aimName(saved.smart.aim).toLowerCase()} · {t('følger vekten din', 'follows your weight')}
          </p>
        )}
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
