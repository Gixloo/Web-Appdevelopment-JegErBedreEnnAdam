// Innstillinger på egen side, åpnes med tannhjulet øverst til høyre på Profil. Settings on their own page.
import { Page } from '../../components/ui';
import { t } from '../../i18n';
import { SettingsSection } from './ProfilePage';

export function SettingsPage() {
  return (
    <Page title={t('Innstillinger', 'Settings')} back>
      <SettingsSection />
    </Page>
  );
}
