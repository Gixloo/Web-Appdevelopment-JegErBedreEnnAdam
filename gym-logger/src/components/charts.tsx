import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { locale, t } from '../i18n';
import { num } from '../lib/format';
import { labelIndices, niceTicks, timeTicks } from './chartScale';

/**
 * Felles grafstil: én serie i aksentfargen (--color-accent-chart, minst 3:1 mot bakgrunnen), alt annet nøytralt:
 * tynne rutelinjer, aksetekst i blyantgrått (11 px), runde tall på y-aksen og høyst fem datoer under.
 * Shared chart style: one series in the accent, everything else neutral; hairline grid, 11 px pencil axis text,
 * round y ticks and at most five dates.
 */
const SERIES = 'var(--color-accent-chart)';
const AXIS = {
  stroke: 'var(--color-pencil)',
  tick: { fontSize: 11, fill: 'var(--color-pencil)' },
  tickLine: false,
  axisLine: false,
} as const;
const GRID = { stroke: 'var(--color-line)', strokeWidth: 1, vertical: false } as const;
/** Grafhøyden, lik for linjer og stolper (med aksene). One chart height, axes included. */
const HEIGHT = 'h-48';

export interface ChartPoint {
  /** Kort tekst under grafen, f.eks. «14. sep». Short axis label. */
  x: string;
  y: number;
  /** Tidspunkt (ms) for en ekte tidsakse, så hull mellom øktene syns. Timestamp for a true time axis. */
  t?: number;
  /** Lengre tekst i verktøytipset, f.eks. «Uka fra 14. sep». Longer tooltip label. */
  tip?: string;
}

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Y-aksetall: fullt under 10 000 (med mellomrom), ellers kort («15k»). Full under 10,000, compact above. */
export function axisNumber(v: number): string {
  if (Math.abs(v) >= 10_000) return new Intl.NumberFormat(locale(), { notation: 'compact', maximumFractionDigits: 1 }).format(v);
  return num(v, 1);
}

/** Verktøytips: verdien først og tydelig, datoen under i dempet tekst. Value first, date below. */
function Tip({ active, payload, fmt }: { active?: boolean; payload?: readonly { payload?: unknown }[]; fmt: (v: number) => string }) {
  const p = payload?.[0]?.payload as ChartPoint | undefined;
  if (!active || !p) return null;
  return (
    <div className="rounded-xl bg-raised px-3 py-2 shadow-[0_4px_16px_rgb(0_0_0/0.25)]">
      <div className="font-num text-[15px] leading-tight text-ink">{fmt(p.y)}</div>
      <div className="mt-0.5 text-xs text-muted">{p.tip ?? p.x}</div>
    </div>
  );
}

/** Kort oppsummering for skjermlesere. A short spoken summary of the data. */
function summary(label: string, data: ChartPoint[], fmt: (v: number) => string, total: boolean) {
  const head = `${t('Graf', 'Chart')}: ${label}`;
  if (data.length === 0) return head;
  const first = data[0];
  const last = data[data.length - 1];
  const top = data.reduce((b, d) => (d.y > b.y ? d : b));
  const parts = [`${first.tip ?? first.x} – ${last.tip ?? last.x}`];
  if (total) parts.push(`${t('totalt', 'total')} ${fmt(data.reduce((s, d) => s + d.y, 0))}`);
  else parts.push(`${t('fra', 'from')} ${fmt(first.y)} ${t('til', 'to')} ${fmt(last.y)}`);
  parts.push(`${t('høyest', 'highest')} ${fmt(top.y)} (${top.tip ?? top.x})`);
  return `${head}. ${parts.join(', ')}.`;
}

/**
 * Linjegraf for én verdi over tid (1RM, kroppsvekt). Bare siste punkt får en prikk (med ring i
 * bakgrunnsfargen), med mindre det er få punkter. Trenger minst to punkter; ellers en rolig melding.
 * Line chart for one value over time; only the newest point gets a dot unless the data is sparse.
 */
export function LineTrend({
  data,
  label,
  unit,
  format,
  decimals = 1,
  surface = 'var(--color-bg)',
  empty,
}: {
  data: ChartPoint[];
  label: string;
  unit: string;
  /** Hele teksten for en verdi (med enhet). Full text for a value, unit included. */
  format?: (v: number) => string;
  decimals?: number;
  /** Fargen bak grafen, for ringen rundt prikkene. The colour behind the chart, for the dot ring. */
  surface?: string;
  /** Tekst når det er for få punkter. Text when there are too few points. */
  empty?: string;
}) {
  const fmt = format ?? ((v: number) => `${num(v, decimals)} ${unit}`);
  const timed = data.length > 0 && data.every((d) => d.t !== undefined);
  const rows = useMemo(() => data.map((d, i) => ({ ...d, i })), [data]);
  const y = useMemo(() => niceTicks(Math.min(...data.map((d) => d.y)), Math.max(...data.map((d) => d.y))), [data]);
  const xTicks = useMemo(() => (timed ? timeTicks(data.map((d) => d.t!)) : labelIndices(data.length, 4)), [data, timed]);
  const xLabel = useMemo(() => new Map(data.map((d, i) => [timed ? d.t! : i, d.x])), [data, timed]);

  if (data.length < 2) return <ChartEmpty text={empty ?? t('For få punkter til en graf.', 'Too few points for a chart.')} />;
  const sparse = data.length <= 8;
  const animate = !reducedMotion();
  return (
    <div className={HEIGHT} role="img" aria-label={summary(label, data, fmt, false)}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 14, left: 0, bottom: 0 }}>
          <CartesianGrid {...GRID} />
          <XAxis
            {...AXIS}
            dataKey={timed ? 't' : 'i'}
            type="number"
            scale={timed ? 'time' : 'linear'}
            domain={['dataMin', 'dataMax']}
            ticks={xTicks}
            interval="preserveStartEnd"
            minTickGap={12}
            tickFormatter={(v: number) => xLabel.get(v) ?? ''}
            tickMargin={6}
          />
          <YAxis {...AXIS} width={40} domain={y.domain} ticks={y.ticks} tickFormatter={axisNumber} allowDataOverflow={false} />
          <Tooltip
            content={(p) => <Tip active={p.active} payload={p.payload} fmt={fmt} />}
            cursor={{ stroke: 'var(--color-pencil)', strokeWidth: 1 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="y"
            stroke={SERIES}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            isAnimationActive={animate}
            animationDuration={500}
            dot={(p: { cx?: number; cy?: number; index?: number }) =>
              (sparse || p.index === data.length - 1) && p.cx !== undefined && p.cy !== undefined ? (
                <circle key={p.index} cx={p.cx} cy={p.cy} r={4} fill={SERIES} stroke={surface} strokeWidth={2} />
              ) : (
                <g key={p.index} />
              )
            }
            activeDot={{ r: 5, fill: SERIES, stroke: surface, strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * Stolper per dag, uke eller måned (fra 0). Stolpene er høyst 24 px brede med runde topper.
 * Bars per day, week or month, from zero; at most 24 px wide with rounded tops.
 */
export function BarTrend({
  data,
  label,
  unit,
  tick,
  decimals = 0,
  integer = false,
  format,
  empty,
}: {
  data: ChartPoint[];
  label: string;
  unit: string;
  /** Egen tekst på y-aksen, f.eks. «4 t». Own y-axis text, e.g. "4 hrs". */
  tick?: (v: number) => string;
  decimals?: number;
  /** Bare hele tall på aksen (antall økter). Whole numbers only (workout counts). */
  integer?: boolean;
  format?: (v: number) => string;
  /** Tekst når alle stolpene er 0. Text when every bar is zero. */
  empty?: string;
}) {
  const fmt = format ?? ((v: number) => `${num(v, decimals)} ${unit}`);
  const rows = useMemo(() => data.map((d, i) => ({ ...d, i })), [data]);
  const y = useMemo(() => niceTicks(0, Math.max(0, ...data.map((d) => d.y)), { zero: true, integer }), [data, integer]);
  const xTicks = useMemo(() => labelIndices(data.length, 5), [data]);

  if (data.every((d) => d.y === 0))
    return <ChartEmpty text={empty ?? t('Ingenting i denne perioden ennå.', 'Nothing in this period yet.')} />;
  return (
    <div className={HEIGHT} role="img" aria-label={summary(label, data, fmt, true)}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="20%">
          <CartesianGrid {...GRID} />
          <XAxis {...AXIS} dataKey="i" ticks={xTicks} interval={0} tickFormatter={(i: number) => data[i]?.x ?? ''} tickMargin={6} />
          <YAxis {...AXIS} width={40} domain={y.domain} ticks={y.ticks} tickFormatter={tick ?? axisNumber} />
          <Tooltip
            content={(p) => <Tip active={p.active} payload={p.payload} fmt={fmt} />}
            cursor={{ fill: 'var(--color-ink)', fillOpacity: 0.06, stroke: 'none' }}
            isAnimationActive={false}
          />
          <Bar
            dataKey="y"
            radius={[4, 4, 0, 0]}
            fill={SERIES}
            maxBarSize={24}
            isAnimationActive={!reducedMotion()}
            animationDuration={500}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Tom graf: samme høyde, så siden ikke hopper. Empty chart at the same height, so nothing jumps. */
export function ChartEmpty({ text }: { text: string }) {
  return (
    <div className={`${HEIGHT} grid place-items-center rounded-2xl bg-surface px-6 text-center`}>
      <p className="max-w-[16rem] text-sm text-muted">{text}</p>
    </div>
  );
}
