import { useEffect, useState } from 'react';
import { social, type FollowCounts as Counts } from '../../social';
import { useGraph } from '../../social/graph';
import { t } from '../../i18n';

/** «12 følgere · 8 følger». Henter på nytt når dine egne følgere endres. Skjules om tallene ikke kan hentes. */
export function FollowCounts({ userId, className = '', onClick }: { userId: string; className?: string; onClick?: () => void }) {
  const { rel } = useGraph();
  const [c, setC] = useState<Counts | null>(null);
  const key = `${rel.followers.length}/${rel.following.length}`;
  useEffect(() => {
    const b = social();
    if (!b) return;
    let live = true;
    b.followCounts(userId)
      .then((r) => live && setC(r))
      .catch(() => live && setC(null));
    return () => {
      live = false;
    };
  }, [userId, key]);
  if (!c) return null;
  // Som på Instagram: tallet først, så en fast merkelapp («1 Følgere · 0 Følger»)
  const body = (
    <>
      <span>
        <b className="font-num text-ink">{c.followers}</b> {t('Følgere', 'Followers')}
      </span>
      <span aria-hidden="true" className="text-faint">
        ·
      </span>
      <span>
        <b className="font-num text-ink">{c.following}</b> {t('Følger', 'Following')}
      </span>
    </>
  );
  const cls = `flex items-center gap-2 text-sm text-muted ${className}`;
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={`${cls} active:opacity-70`}
      data-follow-counts
      aria-label={t(
        `${c.followers} følgere, følger ${c.following}. Vis folk`,
        `${c.followers} followers, ${c.following} following. Show people`,
      )}
    >
      {body}
    </button>
  ) : (
    <p className={cls} data-follow-counts>
      {body}
    </p>
  );
}
