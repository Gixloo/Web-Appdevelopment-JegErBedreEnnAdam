import { showToast } from '../../components/toast';
import { useAutosave } from '../../lib/autosave';
import { useUser } from '../../auth/AuthProvider';
import { celebrateSet } from '../../lib/strengthLive';
import { showLevelEvent } from '../../components/levelUp';
import { useEffect, useRef, useState } from 'react';
import type { ExerciseKind, WorkoutSet } from '../../db/types';
import { SET_TYPE_SHORT } from '../../db/types';
import { toggleSetDone, updateSet } from '../../db/repo';
import { fromDisplay, num, parseNum, toDisplay } from '../../lib/format';
import { formatSetShort, kindColumns } from '../../lib/kinds';
import { cleanStats, formatStats, sportStats } from '../../lib/sports';
import { stopRest, useNow } from './restTimer';
import { PR_LABEL, type PRKind } from '../../lib/calc';
import { buzz } from '../../lib/haptics';
import { Icon } from '../../components/Icon';
import { PRBadge } from '../../components/ui';
import { locale, t } from '../../i18n';
import { SET_TYPE_COLOR } from '../../lib/setTypes';
import { SUSPICIOUS_KG } from '../../lib/perHand';
import { saveSetWeight } from './weightGuard';

/**
 * Tall i feltet: uten tusenskille, så «1,000» (engelsk) ikke leses tilbake som 1.
 * A number in the field: no grouping, so "1,000" (English) is not read back as 1.
 */
export function fieldNum(v: number): string {
  return v.toLocaleString(locale(), { maximumFractionDigits: 2, useGrouping: false });
}

/**
 * Bare sifre og ett desimaltegn (komma eller punktum). Tastatur på Android og PC kan ellers gi bokstaver,
 * minus eller to komma. Reps avrundes ved lagring. Only digits and one decimal separator.
 */
export function cleanNumber(s: string): string {
  const kept = s.replace(/[^\d.,]/g, '');
  const sep = kept.search(/[.,]/);
  return sep < 0 ? kept : kept.slice(0, sep + 1) + kept.slice(sep + 1).replace(/[.,]/g, '');
}

/**
 * Felt som holder egen tekst mens du skriver. Lagrer kort etter siste tastetrykk (og straks
 * hvis appen lukkes), og når du forlater feltet. Enter kaller `onEnter` med verdien.
 */
function NumField({
  value,
  onCommit,
  onEnter,
  label,
  decimal,
  done,
  field,
  placeholder = '0',
}: {
  value: number;
  onCommit: (v: number) => void;
  onEnter: (v: number, el: HTMLInputElement) => void;
  label: string;
  decimal?: boolean;
  done: boolean;
  field: 'weight' | 'reps';
  placeholder?: string;
}) {
  const show = (v: number) => (v ? fieldNum(v) : '');
  const [text, setText] = useState(show(value));
  const [focused, setFocused] = useState(false);
  // Satt når Enter har tatt seg av lagringen, så blur ikke lagrer en gang til.
  const handled = useRef(false);
  // Satt fra fokus til fingeren slippes, så slippet ikke flytter markøren og opphever markeringen (iPhone).
  // Set from focus until the finger lifts, so the release does not collapse the selection (iPhone).
  const justFocused = useRef(false);
  const autosave = useAutosave();
  const committed = useRef(value);
  committed.current = value;
  useEffect(() => {
    if (!focused) setText(show(value));
  }, [value, focused]);
  return (
    <input
      aria-label={label}
      data-field={field}
      inputMode={decimal ? 'decimal' : 'numeric'}
      enterKeyHint={field === 'weight' ? 'next' : 'done'}
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      maxLength={7}
      // Grå boks før settet er gjort; når det er gjort, står tallet rett på den fargede raden (som Hevy).
      // A grey box until the set is done; then the number sits plainly on the coloured row.
      className={`font-num h-11 w-full min-w-0 rounded-lg border-2 border-transparent text-center text-xl font-bold caret-accent outline-none transition-colors selection:bg-accent-soft selection:text-ink placeholder:text-sm placeholder:font-medium placeholder:text-pencil focus:border-accent ${
        done ? 'bg-transparent text-ink' : 'bg-raised'
      }`}
      value={text}
      placeholder={placeholder}
      onFocus={(e) => {
        setFocused(true);
        handled.current = false;
        justFocused.current = true;
        // Marker alt, så det du skriver erstatter tallet. iPhone trenger et nytt forsøk etter fokus.
        // Select all so typing replaces the number. iPhone needs a second try after focus.
        const el = e.currentTarget;
        const before = el.value;
        el.select();
        requestAnimationFrame(() => {
          // Bare hvis ingenting er skrevet ennå. Only if nothing has been typed yet.
          if (document.activeElement === el && el.value === before) el.setSelectionRange(0, el.value.length);
        });
      }}
      onMouseUp={(e) => {
        if (justFocused.current) e.preventDefault();
        justFocused.current = false;
      }}
      onChange={(e) => {
        justFocused.current = false;
        const next = cleanNumber(e.target.value);
        setText(next);
        autosave.schedule(() => {
          const v = Math.max(0, parseNum(next));
          if (v !== committed.current) onCommit(v);
        });
      }}
      onBlur={() => {
        setFocused(false);
        justFocused.current = false;
        autosave.cancel();
        if (handled.current) return;
        const v = parseNum(text);
        if (v !== committed.current) onCommit(Math.max(0, v));
      }}
      onKeyDown={(e) => {
        justFocused.current = false;
        if (e.key !== 'Enter') return;
        e.preventDefault();
        autosave.cancel();
        handled.current = true;
        onEnter(Math.max(0, parseNum(text)), e.currentTarget);
      }}
    />
  );
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Flytter fokus til vektfeltet i neste uferdige set (i hele økta). */
function focusNextSet(from: HTMLElement) {
  const rows = [...document.querySelectorAll<HTMLElement>('[data-set-row]')];
  const i = rows.indexOf(from.closest('[data-set-row]') as HTMLElement);
  const next = rows.slice(i + 1).find((r) => r.dataset.done !== '1');
  const input = next?.querySelector<HTMLInputElement>('[data-field="weight"]');
  if (input) {
    // Én rolig rulling i stedet for at fokus hopper først og rullingen så drar etter.
    // One calm scroll instead of focus jumping first and the smooth scroll dragging after.
    input.focus({ preventScroll: true });
    input.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
  } else {
    from.blur();
  }
}

export const SET_GRID = 'grid grid-cols-[2.25rem_minmax(0,1fr)_4.75rem_4rem_3.25rem] items-center gap-2';

export function SetRow({
  set,
  label,
  previous,
  unit,
  prs,
  onCompleted,
  onMenu,
  targetReps,
  refKg = 0,
  kind = 'weight',
  perHand = false,
  current,
}: {
  set: WorkoutSet;
  /** Nummer for vanlige sets. */
  label: number | string;
  previous?: WorkoutSet;
  unit: 'kg' | 'lbs';
  prs?: PRKind[];
  onCompleted: () => void;
  onMenu: () => void;
  /** Mål-reps fra rutinen, vist som hint i et tomt reps-felt. */
  targetReps?: number | null;
  /** Beste beregnede 1RM fra tidligere økter (kg), for vektvakta. 0 = ingen historikk. */
  refKg?: number;
  kind?: ExerciseKind;
  /** Manual/kettlebell: vekten gjelder én (advarsel over 50 kg). */
  perHand?: boolean;
  /** Neste set som skal gjøres i økta («du er her»). */
  current?: boolean;
}) {
  const user = useUser();
  const done = !!set.completed_at;
  // Rekorden kom nettopp (settet ble fullført for under 8 s siden): merket animeres inn. Ikke når en gammel økt åpnes.
  // The record just happened (set completed under 8 s ago): the badge animates in. Not when an old workout is opened.
  const freshPr = done && Date.now() - new Date(set.completed_at!).getTime() < 8000;
  const [timingFrom, setTimingFrom] = useState<number | null>(null);
  const now = useNow(250, timingFrom !== null);
  const complete = async () => {
    if (await toggleSetDone(set.id)) {
      void buzz(20);
      onCompleted();
      void celebrateSet(user.id, set.id, showLevelEvent, (m) => showToast(m, undefined, 7000));
    } else {
      // Settet ble angret: hvilen (og varselet på serveren) gjelder ikke lenger.
      void stopRest();
    }
  };
  // Tidsøvelser: tomt set + ✓ starter tidtaking; neste trykk stopper, fyller inn sekundene og fullfører.
  const usesStopwatch = kind === 'time' && !done && (set.reps === 0 || timingFrom !== null);
  const onCheck = async () => {
    if (!usesStopwatch) return complete();
    if (timingFrom === null) {
      setTimingFrom(Date.now());
      void buzz(10);
      return;
    }
    const secs = Math.max(1, Math.round((Date.now() - timingFrom) / 1000));
    setTimingFrom(null);
    await updateSet(set.id, { reps: secs });
    await complete();
  };
  const prevLabel = previous ? formatSetShort(previous, kind, unit) : '–';
  // Fyller inn forrige gang, med et lite blink i feltene så du ser at det skjedde (også når tallene var like).
  // Fills in last time, with a brief flash in the fields so you see it happened (even when the numbers matched).
  const reusePrevious = async (from: HTMLElement) => {
    if (!previous) return;
    const fields = from.closest('[data-set-row]')?.querySelectorAll('input');
    await updateSet(set.id, { weight: previous.weight, reps: previous.reps, distance_km: previous.distance_km ?? null });
    void buzz(10);
    if (!fields || reducedMotion()) return;
    const tint = getComputedStyle(document.documentElement).getPropertyValue('--color-accent-soft').trim();
    fields.forEach((el) => el.animate?.([{ backgroundColor: tint }, {}], { duration: 500, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }));
  };
  const short = SET_TYPE_SHORT[set.set_type];
  const cols = kindColumns(kind, unit, set.exercise_id);
  const firstIsDistance = kind === 'cardio';
  // Sport: første felt er hovedtallet (mål, poeng osv.), lagret i stats. Sport: the first field is the main stat.
  const mainStat = kind === 'sport' ? sportStats(set.exercise_id)[0] : null;
  const firstValue = mainStat ? (set.stats?.[mainStat.key] ?? 0) : firstIsDistance ? (set.distance_km ?? 0) : toDisplay(set.weight, unit);
  const saveFirst = async (v: number) => {
    if (mainStat) {
      await updateSet(set.id, { stats: cleanStats({ ...set.stats, [mainStat.key]: v }) });
      return;
    }
    if (firstIsDistance) {
      await updateSet(set.id, { distance_km: v });
      return;
    }
    const kg = fromDisplay(v, unit);
    // Vektvakta: over taket lagres ikke; et stort hopp lagres, men gir et «skrivefeil?»-varsel.
    if (!(await saveSetWeight(set, kg, kind === 'weight' ? refKg : 0, unit))) return;
    // Manualer: over 50 kg per stk er trolig begge lagt sammen. Si fra hver gang, med «Del på to» rett i varselet.
    if (perHand && kind === 'weight' && kg >= SUSPICIOUS_KG && kg !== set.weight) {
      showToast(
        t(
          `${num(v)} ${unit} per manual? Logg vekten på én, ikke begge til sammen.`,
          `${num(v)} ${unit} per dumbbell? Log the weight of one, not both together.`,
        ),
        { label: t('Del på to', 'Halve it'), onClick: () => void updateSet(set.id, { weight: Math.round((kg / 2) * 100) / 100 }) },
        9000,
      );
    }
  };
  const secondLabel =
    kind === 'time' ? t('Sekunder', 'Seconds') : kind === 'cardio' || kind === 'sport' ? t('Minutter', 'Minutes') : 'Reps';
  const firstLabel = mainStat
    ? cols.first
    : kind === 'cardio'
      ? t('Distanse', 'Distance')
      : kind === 'weight'
        ? t('Vekt', 'Weight')
        : t('Ekstra vekt', 'Extra weight');
  // Annen sportsstatistikk enn hovedtallet vises under raden. Other stats show under the row.
  const extraStats = mainStat ? formatStats(set.exercise_id, cleanStats({ ...set.stats, [mainStat.key]: 0 })) : '';
  return (
    <div
      // Fullført: hele raden i din farge, kant til kant i kortet. Done: the whole row in your colour, edge to edge.
      className={`px-2.5 py-0.5 transition-colors ${done ? 'bg-mark-soft' : ''}`}
      data-set-row
      data-done={done ? '1' : '0'}
      aria-current={current ? 'step' : undefined}
    >
      <div className={`${SET_GRID} px-1 py-0.5`}>
        <button
          type="button"
          onClick={onMenu}
          aria-label={`Set ${label}, ${t('rediger', 'edit')}`}
          className="font-num h-10 rounded-xl text-center text-base font-bold active:bg-raised"
          style={{ color: set.set_type === 'normal' ? 'var(--color-muted)' : SET_TYPE_COLOR[set.set_type] }}
        >
          {short || label}
        </button>
        <button
          type="button"
          // Hele cellen er trykkflate (44 px høy), ikke bare teksten. Prikket strek under: trykk for å bruke forrige gang.
          // The whole cell is the tap target, not just the text. Dotted underline: tap to reuse last time.
          className="font-num flex h-11 min-w-0 items-center text-left text-sm text-pencil active:text-muted"
          aria-label={previous ? `${t('Bruk forrige', 'Use previous')}: ${prevLabel}` : t('Ingen forrige', 'No previous')}
          onClick={(e) => void reusePrevious(e.currentTarget)}
        >
          <span className={`truncate ${previous ? 'underline decoration-dotted decoration-1 underline-offset-4' : ''}`}>{prevLabel}</span>
        </button>
        <NumField
          label={
            kind === 'weight'
              ? `${t('Vekt', 'Weight')} set ${label} (${unit})`
              : mainStat
                ? `${firstLabel} set ${label}`
                : `${firstLabel} set ${label} (${cols.first.replace('+', '')})`
          }
          field="weight"
          decimal={!mainStat}
          done={done}
          value={firstValue}
          // Spøkelsestall: forrige gangs vekt i blyantgrått når feltet er tomt. Ghost value from last time.
          placeholder={kind === 'weight' ? (previous?.weight ? fieldNum(toDisplay(previous.weight, unit)) : '0') : '–'}
          onCommit={(v) => void saveFirst(v)}
          onEnter={(v, el) => {
            if (v !== firstValue) void saveFirst(v);
            el.closest('[data-set-row]')?.querySelector<HTMLInputElement>('[data-field="reps"]')?.focus();
          }}
        />
        <NumField
          label={`${secondLabel} set ${label}`}
          field="reps"
          done={done}
          value={timingFrom !== null ? Math.round((now - timingFrom) / 1000) : set.reps}
          placeholder={
            targetReps
              ? `${t('mål', 'goal')} ${targetReps}`
              : previous?.reps
                ? String(previous.reps)
                : kind === 'time'
                  ? t('sek', 'sec')
                  : kind === 'cardio' || kind === 'sport'
                    ? 'min'
                    : '0'
          }
          onCommit={(v) => void updateSet(set.id, { reps: Math.round(v) })}
          onEnter={async (v, el) => {
            // Lagre først, så fullføre: rekkefølgen hindrer at fullføringen overskriver reps.
            if (Math.round(v) !== set.reps) await updateSet(set.id, { reps: Math.round(v) });
            if (!done) await complete();
            focusNextSet(el);
          }}
        />
        <button
          type="button"
          aria-label={
            done
              ? `${t('Angre set', 'Undo set')} ${label}`
              : usesStopwatch
                ? timingFrom === null
                  ? `${t('Start tidtaking set', 'Start timing set')} ${label}`
                  : `${t('Stopp tidtaking set', 'Stop timing set')} ${label}`
                : `${t('Fullfør set', 'Complete set')} ${label}`
          }
          aria-pressed={done}
          // Grå knapp, fylt i brukerens farge når settet er gjort. Grey button, filled with the user's colour when done.
          // «press»: krymper litt under fingeren, så trykket kjennes. Shrinks a little under the finger.
          className={`press mx-auto grid size-11 place-items-center rounded-lg ${
            done
              ? 'animate-stamp bg-mark text-on-mark'
              : timingFrom !== null
                ? 'animate-pulse border-2 border-accent text-accent-strong'
                : 'bg-raised text-faint active:bg-line'
          }`}
          onClick={() => void onCheck()}
        >
          <Icon name={usesStopwatch ? 'stopwatch' : 'check'} strokeWidth={usesStopwatch ? 2.2 : 3} />
        </button>
      </div>
      {extraStats && (
        <button type="button" onClick={onMenu} className="block pr-1 pb-2 pl-12 text-left text-[13px] text-muted">
          {extraStats}
        </button>
      )}
      {prs && prs.length > 0 && (
        <div className={`flex flex-wrap gap-1 pr-1 pb-2 pl-12${freshPr ? ' pr-row-in' : ''}`}>
          {prs.map((p, i) => (
            <PRBadge key={p} label={PR_LABEL[p]} fresh={freshPr} delay={i * 90} />
          ))}
        </div>
      )}
    </div>
  );
}
