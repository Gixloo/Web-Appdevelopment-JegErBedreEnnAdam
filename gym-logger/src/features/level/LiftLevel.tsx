import { Link } from 'react-router-dom';
import { TierEmblem, tierAccent } from '../../components/TierBadge';
import { useStrength } from '../../lib/strengthLive';
import { ACTIVE_DAYS, TIER_COUNT, isRanked, tierAt } from '../../lib/strength';
import { useSetting } from '../../lib/settings';
import { num, toDisplay } from '../../lib/format';
import { t } from '../../i18n';

/** Nivået for ett løft på øvelsessiden. Vises bare for rangerte øvelser. */
export function LiftLevel({ exerciseId }: { exerciseId: string }) {
  const data = useStrength();
  const unit = useSetting('unit');
  if (!isRanked(exerciseId) || !data) return null;
  const lift = data.profile.lifts.find((l) => l.exerciseId === exerciseId);
  const kg = (v: number) => `${num(toDisplay(v, unit), 1)} ${unit}`;
  const next = lift && lift.tier.index < TIER_COUNT - 1 ? tierAt(lift.tier.index + 1) : null;
  return (
    <Link
      to="/level"
      className={`mt-3 flex items-center gap-3 rounded-xl bg-raised px-3 py-2.5 ${lift && !lift.active ? 'opacity-60 grayscale' : ''}`}
    >
      <TierEmblem index={lift?.tier.index ?? 0} size={36} />
      <div className="min-w-0 flex-1 text-sm">
        <div className="font-semibold" style={lift ? { color: tierAccent(lift.tier.index) } : undefined}>
          {lift ? lift.tier.name : t('Rangert løft', 'Ranked lift')}
        </div>
        <div className="text-[13px] text-muted">
          {lift && lift.capped && lift.active
            ? t(
                `Maskinløft: taket er nådd (maks Sterk). Hovedløftet kan gi høyere nivå.`,
                `Machine lift: cap reached (max Strong). The main lift can go higher.`,
              )
            : lift && !lift.active
              ? t(
                  `Ikke trent siste ${ACTIVE_DAYS} dager, teller ikke i nivået nå.`,
                  `Not trained in the last ${ACTIVE_DAYS} days, so it does not count in your level now.`,
                )
              : lift
                ? lift.measure === 'reps'
                  ? // Kroppsvektløft: reps med kroppsvekt (vektede sett er omregnet).
                    next && lift.nextTier
                    ? t(
                        `Tilsvarer ${Math.round(lift.best)} reps med kroppsvekt. Klarer du ${Math.ceil(lift.nextTier)}, blir du ${next.name}.`,
                        `Equal to ${Math.round(lift.best)} reps at bodyweight. Do ${Math.ceil(lift.nextTier)} to reach ${next.name}.`,
                      )
                    : t(
                        `${Math.round(lift.best)} reps med kroppsvekt · toppnivået`,
                        `${Math.round(lift.best)} reps at bodyweight · top level`,
                      )
                  : next && lift.nextTier
                    ? t(
                        `1RM nå ${kg(lift.best)}. Klarer du ${kg(lift.nextTier)}, blir du ${next.name}.`,
                        `1RM now ${kg(lift.best)}. Lift ${kg(lift.nextTier)} to reach ${next.name}.`,
                      )
                    : t(`1RM ${kg(lift.best)} · toppnivået`, `1RM ${kg(lift.best)} · top level`)
                : t('Logg et set for å få nivå på dette løftet.', 'Log a set to get a level on this lift.')}
        </div>
      </div>
    </Link>
  );
}
