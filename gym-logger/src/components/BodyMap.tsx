import { useId, useState } from 'react';
import type { MuscleGroup } from '../db/types';
import { MUSCLE_LABEL } from '../db/types';
import { loadLevel, type MuscleLoad } from '../lib/stats';
import { t } from '../i18n';
import { dateLong, num } from '../lib/format';
import { BACK, BODY, FRONT, type Part } from './bodymap/anatomy';

// Anatomisk kropp forfra og bakfra (se bodymap/anatomy.ts). Hver muskel tegnes i tre lag: farge (grå, eller
// aksentfargen etter hvor mye gruppen er trent), tynne fiberstriper i muskelens retning og en myk skygge med
// en mørk kant som gir volum. Sener tegnes i en lysere farge under musklene.
// Anatomical body: colour, fibre stripes and soft shading per muscle; lighter tendons underneath.

/** Fiberretning rundet til nærmeste 15°, så det holder med noen få mønstre. Fibre angle rounded to 15°. */
const fibreAngle = (a: number) => {
  const r = Math.round(a / 15) * 15;
  return ((((r + 90) % 180) + 180) % 180) - 90;
};

const VIEW = { w: 100, h: 206 };
const FIGURES: Record<'front' | 'back', Part[]> = { front: FRONT, back: BACK };
/** Musklene vokser litt (en kant i samme farge), så de møtes uten mørke hull. Ikke magen og sagmuskelen, der
 * de lyse senelinjene skal synes. Muscles grow slightly to meet; not the abs and serratus. */
const GROW = 0.9;
const grows = (name: string) => !/^(rectus_abdominis|serratus|tendon_|patella|head|hand|foot)/.test(name);
const ANGLES = [...new Set([...FRONT, ...BACK].map((p) => fibreAngle(p[3])))];

type Skin = { body: string; muscle: string; tendon: string; neutral: string };
/** Appen: temafarger (--color-tendon og --color-muscle i index.css, egne for lys modus). In the app: theme colours. */
const APP_SKIN: Skin = {
  body: 'var(--color-muscle)',
  muscle: 'var(--color-muscle)',
  tendon: 'var(--color-tendon)',
  neutral: 'color-mix(in srgb, var(--color-tendon) 55%, var(--color-muscle))',
};
/** Delekort tegnes på canvas og kan ikke lese CSS-variabler: faste mørke farger. Share cards: fixed dark colours. */
const SKIN: Skin = { body: '#3f3f44', muscle: '#3f3f44', tendon: '#76767b', neutral: '#58585d' };
const MIX = [0, 45, 65, 82, 100];

/** Fyllfarge for et nivå 0–4 med aksentfargen som CSS-variabel (appen). */
const FILL = MIX.map((p) => (p ? `color-mix(in srgb, var(--color-accent) ${p}%, ${APP_SKIN.muscle})` : APP_SKIN.muscle));

function BodySvg({
  view,
  fillOf,
  strokeOf,
  onSelect,
  className,
  skin = APP_SKIN,
}: {
  view: keyof typeof FIGURES;
  skin?: Skin;
  fillOf: (g: MuscleGroup) => string;
  strokeOf?: (g: MuscleGroup) => string | undefined;
  onSelect?: (g: MuscleGroup) => void;
  className?: string;
}) {
  // Egne id-er per figur, så flere kart på samme side ikke deler mønstre. Unique ids per figure.
  const id = `bm${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <g className={className}>
      <defs>
        <radialGradient id={`${id}-shade`} cx="42%" cy="34%" r="78%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.2" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.42" />
        </radialGradient>
        {ANGLES.map((a) => (
          <pattern key={a} id={`${id}-f${a}`} width="1.2" height="1.2" patternUnits="userSpaceOnUse" patternTransform={`rotate(${a})`}>
            <line x1="0" y1="0.6" x2="1.2" y2="0.6" stroke="#000" strokeOpacity="0.2" strokeWidth="0.3" />
          </pattern>
        ))}
      </defs>
      <path d={BODY} style={{ fill: skin.body }} />
      {FIGURES[view].map(([g, name, d, fibre], i) => {
        const stroke = g ? strokeOf?.(g) : undefined;
        return (
          <g key={i} data-muscle={name}>
            <path
              d={d}
              style={{
                fill: g ? fillOf(g) : name.startsWith('tendon_') ? skin.tendon : skin.neutral,
                stroke: g && grows(name) ? fillOf(g) : undefined,
                strokeWidth: GROW,
                strokeLinejoin: 'round',
                cursor: g && onSelect ? 'pointer' : undefined,
                transition: 'fill 400ms ease, stroke 400ms ease',
              }}
              onClick={g && onSelect ? () => onSelect(g) : undefined}
            />
            {g && <path d={d} fill={`url(#${id}-f${fibreAngle(fibre)})`} pointerEvents="none" />}
            <path
              d={d}
              fill={`url(#${id}-shade)`}
              stroke={stroke ?? '#000'}
              strokeOpacity={stroke ? 1 : name.startsWith('tendon_') ? 0 : 0.45}
              strokeWidth={stroke ? 0.5 : 0.3}
              strokeLinejoin="round"
              pointerEvents="none"
            />
          </g>
        );
      })}
    </g>
  );
}

function Figure({
  view,
  load,
  days,
  selected,
  onSelect,
  title,
}: {
  view: keyof typeof FIGURES;
  load: Map<MuscleGroup, MuscleLoad>;
  days: number;
  selected: MuscleGroup | null;
  onSelect: (g: MuscleGroup) => void;
  title: string;
}) {
  return (
    <figure className="flex flex-col items-center gap-1">
      <svg viewBox={`-2 -2 ${VIEW.w + 4} ${VIEW.h + 4}`} className="h-auto w-full max-w-[160px]" aria-hidden="true">
        <BodySvg
          view={view}
          fillOf={(g) => FILL[loadLevel(load.get(g)?.sets ?? 0, days)]}
          strokeOf={(g) => (selected === g ? 'var(--color-ink)' : undefined)}
          onSelect={onSelect}
        />
      </svg>
      <figcaption className="text-[13px] font-medium text-muted">{title}</figcaption>
    </figure>
  );
}

const MAPPED: MuscleGroup[] = ['Bryst', 'Rygg', 'Skuldre', 'Biceps', 'Triceps', 'Underarmer', 'Mage', 'Bein', 'Rumpe'];

/**
 * Kroppskart: hvilke muskelgrupper som er trent i perioden. Trykk på en del (eller knappene
 * under) for antall sets og når den sist ble trent.
 */
export function BodyMap({
  load,
  days,
  cardioSessions,
  period,
}: {
  load: Map<MuscleGroup, MuscleLoad>;
  days: number;
  cardioSessions: number;
  period?: string;
}) {
  const when = (period ?? t(`siste ${days} dager`, `last ${days} days`)).toLowerCase();
  const [selected, setSelected] = useState<MuscleGroup | null>(null);
  const trained = MAPPED.filter((g) => (load.get(g)?.sets ?? 0) > 0);
  const untrained = MAPPED.filter((g) => !trained.includes(g));
  const summary = trained.length
    ? `${t('Trent', 'Trained')}: ${trained.map((g) => MUSCLE_LABEL[g].toLowerCase()).join(', ')}. ${
        untrained.length ? `${t('Ikke trent', 'Not trained')}: ${untrained.map((g) => MUSCLE_LABEL[g].toLowerCase()).join(', ')}.` : ''
      }`
    : t('Ingen muskelgrupper trent i perioden.', 'No muscle groups trained in this period.');
  const sel = selected ? load.get(selected) : undefined;
  const toggle = (g: MuscleGroup) => setSelected((s) => (s === g ? null : g));

  return (
    // Figurene i et kort, som resten av appen. The figures in a card like the rest of the app.
    <div className="rounded-2xl bg-surface p-4">
      <div className="grid grid-cols-2 gap-4" role="img" aria-label={summary}>
        <Figure view="front" load={load} days={days} selected={selected} onSelect={toggle} title={t('Forfra', 'Front')} />
        <Figure view="back" load={load} days={days} selected={selected} onSelect={toggle} title={t('Bakfra', 'Back')} />
      </div>

      {/* Samme valg som knapper, så kartet kan brukes med tastatur og skjermleser. */}
      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
        {MAPPED.map((g) => {
          const level = loadLevel(load.get(g)?.sets ?? 0, days);
          return (
            <button
              key={g}
              type="button"
              aria-pressed={selected === g}
              onClick={() => toggle(g)}
              className={`press inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium ${
                selected === g ? 'bg-accent text-on-accent' : level ? 'bg-accent-soft text-accent-strong' : 'bg-raised text-muted'
              }`}
            >
              <span
                className="size-2 rounded-full"
                style={{ background: selected === g ? 'var(--color-on-accent)' : level ? FILL[level] : APP_SKIN.muscle }}
              />
              {MUSCLE_LABEL[g]}
            </button>
          );
        })}
      </div>

      {selected && (
        <p className="mt-3 animate-fade rounded-xl bg-raised px-4 py-3 text-sm" role="status">
          <span className="font-semibold">{MUSCLE_LABEL[selected]}</span>
          {' · '}
          {sel && sel.sets > 0 ? (
            <>
              <span className="font-num">{num(sel.sets, 1)}</span> {t('sets', 'sets')} {when}
              {sel.last ? ` · ${t('sist trent', 'last trained')} ${dateLong(sel.last)}` : ''}
            </>
          ) : (
            t(`ikke trent ${when}`, `not trained ${when}`)
          )}
        </p>
      )}

      <div className="mt-3 flex items-center justify-center gap-3 text-[13px] text-muted" aria-hidden="true">
        {[
          [1, '1–3'],
          [2, '4–8'],
          [3, '9–15'],
          [4, '16+'],
        ].map(([lvl, label]) => (
          <span key={lvl} className="inline-flex items-center gap-1">
            <span className="size-3 rounded-full" style={{ background: FILL[lvl as number] }} />
            {label}
          </span>
        ))}
        <span>{t('sets/uke', 'sets/week')}</span>
      </div>

      {cardioSessions > 0 && (
        <p className="mt-2 text-center text-[13px] text-muted">
          + {cardioSessions} {cardioSessions === 1 ? t('kondisjonsøkt', 'cardio session') : t('kondisjonsøkter', 'cardio sessions')}
        </p>
      )}
    </div>
  );
}

/** Blander to hex-farger: `p` prosent av `a` inn i `b`. */
function mixHex(a: string, b: string, p: number): string {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(ch(a, i) * (p / 100) + ch(b, i) * (1 - p / 100))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** Bredde/høyde-forholdet for StaticBody (brukes av delekortene). */
export const STATIC_BODY_RATIO = (VIEW.h + 4) / (VIEW.w * 2 + 16);

/**
 * Begge figurene i én SVG med faste farger, for delekort (tegnes på canvas via et bilde).
 * `levelOf` gir 0–4 per muskelgruppe.
 */
export function StaticBody({ levelOf, accent }: { levelOf: (g: MuscleGroup) => number; accent: string }) {
  const fill = (g: MuscleGroup) => {
    const level = Math.max(0, Math.min(4, levelOf(g)));
    return level ? mixHex(accent, SKIN.muscle, MIX[level]) : SKIN.muscle;
  };
  const w = VIEW.w * 2 + 16;
  const h = VIEW.h + 4;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`-2 -2 ${w} ${h}`} width={w * 5} height={h * 5}>
      <BodySvg view="front" fillOf={fill} skin={SKIN} />
      <g transform={`translate(${VIEW.w + 12} 0)`}>
        <BodySvg view="back" fillOf={fill} skin={SKIN} />
      </g>
    </svg>
  );
}
