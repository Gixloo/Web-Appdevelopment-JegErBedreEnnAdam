import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { db } from '../../db/dexie';
import { foodForDay, totals } from '../../db/repo';
import { useSetting } from '../../lib/settings';
import { toDateInput } from '../../lib/format';
import { t } from '../../i18n';
import { DaySummary } from './DaySummary';

/**
 * Kalorier i dag på Hjem. Vises bare for dem som bruker kaloridagboka (har et mål eller har logget mat).
 * Today's calories on Home, only for people who use the calorie diary.
 */
export function FoodBlock() {
  const navigate = useNavigate();
  const goal = useSetting('foodGoal');
  const today = toDateInput(new Date());
  const data = useLiveQuery(async () => ({ entries: await foodForDay(today), any: (await db.food_entries.limit(1).count()) > 0 }), [today]);
  if (!data || (!goal && !data.any)) return null;
  return (
    <section className="home-block" aria-labelledby="food-title" data-home-food>
      <button type="button" className="block w-full text-left" onClick={() => navigate('/food')}>
        <h2 id="food-title" className="mb-2 text-xs font-semibold tracking-[0.08em] text-muted uppercase">
          {t('Kalorier i dag', 'Calories today')}
        </h2>
        <DaySummary sum={totals(data.entries)} goal={goal} />
      </button>
    </section>
  );
}
