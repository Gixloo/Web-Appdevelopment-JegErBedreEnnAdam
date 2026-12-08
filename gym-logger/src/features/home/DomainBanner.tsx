import { useCachedLiveQuery } from '../../lib/liveCache';
import { db } from '../../db/dexie';
import { backupFileName, downloadJSON, exportBackup, markBackedUp } from '../../db/backup';
import { useUser } from '../../auth/AuthProvider';
import { Button } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { APP_URL, SITE_DOMAIN, onNewDomain, onOldDomain } from '../../lib/site';
import { t } from '../../i18n';

// Øverst på Hjem:
// - På repgrade.app: «Vi er live på repgrade.app» (én gang, kan lukkes).
// - På den gamle github.io-adressen (åpnet fra en installert app som fortsatt ligger i nettleseren): «Vi har flyttet»,
//   med lenke dit. Lokale kontoer får laste ned backup først, siden data på enheten hører til adressen.
const KEY = `domain-live:${SITE_DOMAIN}`;

export function DomainBanner() {
  const user = useUser();
  const dismissed = useCachedLiveQuery('home:domain', async () => !!(await db.kv.get(KEY)), [], true);
  if (onOldDomain()) return <MovedBanner local={user.kind !== 'cloud'} />;
  if (!onNewDomain() || dismissed) return null;
  return (
    <section aria-labelledby="domain-live" className="card relative overflow-hidden border-accent/50 bg-accent-soft/30 p-3.5">
      <div className="flex gap-3 pr-8">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-on-accent">
          <Icon name="sparkle" size={20} />
        </span>
        <div className="min-w-0">
          <h2 id="domain-live" className="font-bold">
            {t(`Vi er live på ${SITE_DOMAIN} 🎉`, `We're now live at ${SITE_DOMAIN} 🎉`)}
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            {t(
              'RepGrade har fått sin egen adresse. Del den gjerne med venner – og legg appen til på Hjem-skjermen herfra.',
              'RepGrade has its own address now. Share it with friends – and add the app to your home screen from here.',
            )}
          </p>
        </div>
      </div>
      <button
        type="button"
        aria-label={t('Lukk', 'Close')}
        onClick={() => void db.kv.put({ key: KEY, value: new Date().toISOString() })}
        className="absolute top-1.5 right-1.5 grid size-9 place-items-center rounded-full text-faint"
      >
        <Icon name="x" size={16} />
      </button>
    </section>
  );
}

function MovedBanner({ local }: { local: boolean }) {
  return (
    <section aria-labelledby="domain-moved" className="card border-warn/50 p-3.5">
      <h2 id="domain-moved" className="font-bold">
        {t(`RepGrade har flyttet til ${SITE_DOMAIN}`, `RepGrade has moved to ${SITE_DOMAIN}`)}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {local
          ? t(
              `Øktene dine ligger på denne enheten under den gamle adressen. Last ned en backup først, åpne ${SITE_DOMAIN} og gjenopprett den under Profil → Data og backup → Importer. Legg så til den nye appen på Hjem-skjermen.`,
              `Your workouts are stored on this device under the old address. Download a backup first, open ${SITE_DOMAIN} and restore it under Profile → Data and backup → Import. Then add the new app to your home screen.`,
            )
          : t(
              `Logg inn med samme konto på ${SITE_DOMAIN}, så kommer alt med. Legg så til den nye appen på Hjem-skjermen og slett denne.`,
              `Sign in with the same account at ${SITE_DOMAIN} and everything comes with you. Then add the new app to your home screen and remove this one.`,
            )}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {local && (
          <Button
            variant="secondary"
            icon="download"
            className="min-h-10 px-3.5 text-sm"
            onClick={async () => {
              downloadJSON(await exportBackup(), backupFileName('json'));
              await markBackedUp();
            }}
          >
            {t('Last ned backup', 'Download backup')}
          </Button>
        )}
        <a href={APP_URL} className="inline-flex min-h-10 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent">
          {t(`Åpne ${SITE_DOMAIN}`, `Open ${SITE_DOMAIN}`)}
        </a>
      </div>
    </section>
  );
}
