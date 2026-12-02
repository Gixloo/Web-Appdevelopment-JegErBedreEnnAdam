import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { folderNames, getActiveWorkout, nextRoutine, reorderRoutines, routineItems, sortedRoutines, startWorkout } from '../../db/repo';
import { buzz } from '../../lib/haptics';
import type { Routine } from '../../db/types';
import { showInfo } from '../../components/confirm';
import { Icon } from '../../components/Icon';
import { t } from '../../i18n';
import { useClosedFolders } from '../../lib/closedFolders';

/** «Dine rutiner» på Hjem: hver rutine med Start, gruppert på mappe, eller veier til egen rutine og programbiblioteket. */
export function RoutinesSection() {
  const navigate = useNavigate();
  const [closed, toggle] = useClosedFolders();
  const data = useLiveQuery(async () => {
    const list = await sortedRoutines();
    const next = await nextRoutine();
    const withItems = await Promise.all(list.map(async (r) => ({ r, count: (await routineItems(r.id)).length })));
    // Brukerens egen rekkefølge (den som dras om), med «står for tur» på riktig rutine. The user's own order.
    return { routines: withItems, nextId: next?.id, folders: folderNames(list) };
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

  const routineRow = (r: Routine, count: number) => (
    <>
      <Link to={`/routines/${r.id}`} className="min-w-0 flex-1 py-2.5">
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
    </>
  );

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
        <div className="flex flex-col gap-2">
          <Link to="/routines/new" className="card flex items-center gap-3 p-4">
            <span className="grid size-10 place-items-center rounded-xl bg-accent text-on-accent">
              <Icon name="plus" size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{t('Lag din egen rutine', 'Make your own routine')}</span>
              <span className="block text-sm text-muted">
                {t('Gi den navn, velg øvelser og legg den i en mappe', 'Name it, pick exercises and put it in a folder')}
              </span>
            </span>
            <Icon name="chevron" size={18} className="text-faint" />
          </Link>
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
        </div>
      ) : (
        // Rutiner uten mappe først, så hver mappe med navnet over (f.eks. «PPLPPL», «PPLUL»). Grouped by folder.
        <div>
          {[null, ...data.folders].map((folder) => {
            const group = data.routines.filter(({ r }) => (r.folder ?? null) === folder);
            if (!group.length) return null;
            return (
              <div key={folder ?? ''} data-folder={folder ?? undefined}>
                {/* Mapper kan lukkes og åpnes; valget huskes (samme som på Rutiner). Folders collapse and expand. */}
                {folder && (
                  <button
                    type="button"
                    onClick={() => toggle(folder)}
                    aria-expanded={!closed.includes(folder)}
                    className="flex min-h-11 w-full items-center gap-2 pt-2 text-left text-xs font-semibold text-pencil"
                  >
                    <Icon
                      name="chevron"
                      size={14}
                      className={`shrink-0 transition-transform ${closed.includes(folder) ? '' : 'rotate-90'}`}
                    />
                    <span className="min-w-0 flex-1 truncate">{folder}</span>
                    <span className="font-num shrink-0">{group.length}</span>
                    {closed.includes(folder) && group.some(({ r }) => r.id === data.nextId) && (
                      <span className="shrink-0">· {t('står for tur', 'up next')}</span>
                    )}
                  </button>
                )}
                {!(folder && closed.includes(folder)) && (
                  <DragList
                    label={folder ?? t('Rutiner', 'Routines')}
                    items={group.map(({ r, count }) => ({ id: r.id, name: r.name, render: () => routineRow(r, count) }))}
                  />
                )}
              </div>
            );
          })}
          <Link to="/routines/new" className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-muted">
            <Icon name="plus" size={16} />
            {t('Ny rutine', 'New routine')}
          </Link>
        </div>
      )}
    </section>
  );
}

/**
 * Rutiner som bobler som kan dras opp og ned i gruppen sin (≡). Den nye rekkefølgen lagres når du slipper.
 * Samme dra-mønster som «Endre rekkefølge» i økta. Routines as boxes you drag (≡) to reorder within the group.
 */
function DragList({ label, items }: { label: string; items: { id: string; name: string; render: () => ReactNode }[] }) {
  const ids = items.map((x) => x.id).join(',');
  const [order, setOrder] = useState<string[]>(() => items.map((x) => x.id));
  const [drag, setDrag] = useState<{ id: string; dy: number } | null>(null);
  const start = useRef<{ y: number; index: number; h: number } | null>(null);
  // Nye eller fjernede rutiner (eller lagret rekkefølge) tas inn når ingen drar. Sync from props when idle.
  useEffect(() => {
    if (!drag) setOrder(ids ? ids.split(',') : []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);
  const byId = new Map(items.map((x) => [x.id, x]));
  const end = () => {
    if (!start.current) return;
    start.current = null;
    setDrag(null);
    if (order.join(',') !== ids) void reorderRoutines(order);
  };
  return (
    <ul className="flex flex-col gap-2" aria-label={label}>
      {order.map((id, i) => {
        const item = byId.get(id);
        if (!item) return null;
        const dragging = drag?.id === id;
        return (
          <li
            key={id}
            data-routine-item
            className={`relative flex items-center gap-1 rounded-xl bg-raised pr-2 ${dragging ? 'z-10 shadow-xl ring-1 ring-accent/40' : ''}`}
            style={dragging ? { transform: `translateY(${drag.dy}px)` } : undefined}
          >
            <span
              role="button"
              tabIndex={-1}
              aria-label={t(`Dra ${item.name}`, `Drag ${item.name}`)}
              className="grid h-14 w-10 shrink-0 cursor-grab touch-none place-items-center text-xl text-faint select-none active:cursor-grabbing"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                const h = (e.currentTarget.closest('li')?.offsetHeight ?? 60) + 8;
                start.current = { y: e.clientY, index: i, h };
                setDrag({ id, dy: 0 });
                void buzz(8);
              }}
              onPointerMove={(e) => {
                const s = start.current;
                if (!s || !drag) return;
                const dy = e.clientY - s.y;
                const cur = order.indexOf(id);
                const target = Math.max(0, Math.min(order.length - 1, s.index + Math.round(dy / s.h)));
                if (target !== cur) {
                  const next = [...order];
                  next.splice(target, 0, ...next.splice(cur, 1));
                  setOrder(next);
                  void buzz(5);
                }
                setDrag({ id, dy: dy - (target - s.index) * s.h });
              }}
              onPointerUp={end}
              onPointerCancel={end}
            >
              ≡
            </span>
            {item.render()}
          </li>
        );
      })}
    </ul>
  );
}
