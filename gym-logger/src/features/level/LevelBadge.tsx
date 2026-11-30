import { Link } from 'react-router-dom';
import { tierAt, TIER_COUNT, type StrengthProfile } from '../../lib/strength';
import { t } from '../../i18n';

/** Nivåmerket under hilsenen på Hjem. Trykk for hele stigen. */
export function LevelBadge({ strength }: { strength: StrengthProfile }) {
  const { tier, score } = strength;
  const top = tier.index === TIER_COUNT - 1;
  const next = top ? null : tierAt(tier.index + 1);
  return (
    <Link
      to="/level"
      aria-label={t(
        `Styrkenivå: ${tier.name}, ${Math.floor(score)} poeng. Se nivåene`,
        `Strength level: ${tier.name}, ${Math.floor(score)} points. See the levels`,
      )}
      // Én tekstlinje, ingen boks eller merke. One line of text, no box or emblem.
      className="text-sm text-muted underline decoration-line underline-offset-4"
    >
      <span className="text-ink">{tier.name}</span>
      <span className="font-num"> · {next ? `${Math.floor(score)}/${next.min}` : `${Math.floor(score)}`}</span>
    </Link>
  );
}
