import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { db } from '../../db/dexie';
import { BodyMap } from '../../components/BodyMap';
import { PRBadge, SectionTitle } from '../../components/ui';
import type { Range } from '../../lib/range';
import { guideFor } from '../../db/library';
import { inRange, rangeBounds, rangeLabel } from '../../lib/range';
import { muscleLoad } from '../../lib/stats';
import { usePRMap } from '../../lib/prs';
import { PR_LABEL } from '../../lib/calc';
import { useSetting } from '../../lib/settings';
import { dateShort } from '../../lib/format';
import { formatSetShort, kindOf } from '../../lib/kinds';
import { exerciseName } from '../../lib/exerciseName';
import { useExerciseMap } from '../workout/ExercisePicker';
import { t } from '../../i18n';

/**
 * Kroppskartet og de siste rekordene. Lå før på Hjem; nå på Fremgang, så Hjem bare viser dagen.
 * Body map and latest records (moved from Home to Progress).
 */
export function BodyAndRecords({ range }: { range: Range }) {
  const unit = useSetting('unit');
  const exMap = useExerciseMap();
  const prMap = usePRMap();
  const data = useLiveQuery(async () => {
    const workouts = await db.workouts.toArray();
    const sets = (await db.sets.toArray()).filter((s) => !s.deleted && s.completed_at);
    return { workouts, sets };
  }, []);
  const body = useMemo(() => {
    if (!data) return null;
    const b = rangeBounds(range);
    const load = muscleLoad(data.sets, exMap, (id) => guideFor(id)?.secondary ?? [], b);
    const cardio = new Set(
      data.sets
        .filter((s) => inRange(s.completed_at, b) && exMap.get(s.exercise_id)?.muscle_group === 'Kondisjon')
        .map((s) => s.workout_id),
    ).size;
    return { load, cardio, days: b.days };
  }, [data, exMap, range]);
  const recentPRs = useMemo(
    () =>
      (data?.sets ?? [])
        .filter((s) => prMap.has(s.id))
        .sort((a, b) => (a.completed_at! < b.completed_at! ? 1 : -1))
        .slice(0, 3),
    [data, prMap],
  );
  if (!body) return null;
  return (
    <>
      <section aria-labelledby="body-map-title">
        <SectionTitle>
          <span id="body-map-title">{t('Trent kropp', 'Muscles trained')}</span>
        </SectionTitle>
        <BodyMap load={body.load} days={body.days} cardioSessions={body.cardio} period={rangeLabel(range)} />
      </section>

      {recentPRs.length > 0 && (
        <section>
          <SectionTitle>{t('Siste rekorder', 'Latest records')}</SectionTitle>
          <ul className="divide-y divide-rule">
            {recentPRs.map((s) => (
              <li key={s.id}>
                <Link to={`/exercise/${s.exercise_id}`} className="flex items-center gap-3 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{exerciseName(exMap.get(s.exercise_id))}</span>
                    <span className="block text-sm text-pencil">{dateShort(s.completed_at!)}</span>
                  </span>
                  <span className="text-right">
                    <span className="font-num block">{formatSetShort(s, kindOf(s.exercise_id), unit)}</span>
                    <PRBadge label={PR_LABEL[prMap.get(s.id)![0]]} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
