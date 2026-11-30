import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { getActiveWorkout, nextRoutine, routineItems, sortedRoutines, startWorkout } from '../../db/repo';
import { showInfo } from '../../components/confirm';
import { Icon } from '../../components/Icon';
import { t } from '../../i18n';

/** «Dine rutiner» på Hjem: hver rutine med Start, eller en vei til programbiblioteket. */
export function RoutinesSection() {
  const navigate = useNavigate();
  const data = useLiveQuery(async () => {
    const list = await sortedRoutines();
    const next = await nextRoutine();
    const withItems = await Promise.all(list.map(async (r) => ({ r, count: (await routineItems(r.id)).length })));
    // Start med den som står for tur, så resten i brukerens rekkefølge (rundt til start igjen).
    const at = withItems.findIndex((x) => x.r.id === next?.id);
    if (at > 0) withItems.push(...withItems.splice(0, at));
    return { routines: withItems, nextId: next?.id };
  }, []);
  if (!data) return null;

  const start = async (routineId: string) => {
    if (await getActiveWorkout()) {
      await showInfo(
        t(
          'Du har allerede en økt i gang. Avslutt den før du starter en ny.',
          'You already have a workout in progress. Finish it before starting a new one.',
        ),
      );
      navigate('/workout');
      return;
    }
    await startWorkout({ routineId });
    navigate('/workout');
  };

  return (
    <section className="home-block" aria-labelledby="routines-title">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 id="routines-title" className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
          {t('Dine rutiner', 'Your routines')}
        </h2>
        <div className="flex gap-4 text-sm text-muted">
          <Link to="/programs">{t('Finn et program', 'Find a program')}</Link>
          {data.routines.length > 0 && <Link to="/routines">{t('Se alle', 'See all')}</Link>}
        </div>
      </div>

      {data.routines.length === 0 ? (
        <Link to="/programs" className="card flex items-center gap-3 p-4">
          <span className="grid size-10 place-items-center rounded-xl bg-accent text-on-accent">
            <Icon name="list" size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{t('Velg et program som passer uka di', 'Pick a program that fits your week')}</span>
            <span className="block text-sm text-muted">
              {t('PPL, overkropp/underkropp, fullkropp og flere', 'PPL, upper/lower, full body and more')}
            </span>
          </span>
          <Icon name="chevron" size={18} className="text-faint" />
        </Link>
      ) : (
        // En enkel liste: navn, antall øvelser og «Start». A plain list.
        <ul className="divide-y divide-rule" aria-label={t('Rutiner', 'Routines')}>
          {data.routines.map(({ r, count }) => (
            <li key={r.id} className="flex items-center gap-3 py-3">
              <Link to={`/routines/${r.id}`} className="min-w-0 flex-1">
                <span className="block truncate">{r.name}</span>
                <span className="block text-sm text-pencil">
                  {t(`${count} øvelser`, `${count} exercises`)}
                  {r.id === data.nextId ? ` · ${t('står for tur', 'up next')}` : ''}
                </span>
              </Link>
              <button
                type="button"
                disabled={!count}
                onClick={() => void start(r.id)}
                aria-label={`${t('Start rutinen', 'Start the routine')} ${r.name}`}
                className="min-h-11 px-2 text-sm font-semibold underline underline-offset-4 disabled:opacity-40"
              >
                {t('Start', 'Start')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
