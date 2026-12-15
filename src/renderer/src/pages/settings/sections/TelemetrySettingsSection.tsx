import { useSettingsActions } from '@renderer/hooks/useSettingsActions'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { useAppSelector } from '@renderer/state/useAppStore'
import { Switch } from '@renderer/ui/Switch'
import SettingLabel from '../components/SettingLabel'
import styles from '../SettingsPage.module.css'

const TelemetrySettingsSection = (): React.JSX.Element => {
  const settings = useAppSelector((state) => state.settings)
  const settingsActions = useSettingsActions()
  const { t } = useTranslation()

  return (
    <>
      <header className={styles.pageHeader}>
        <div className={styles.pageTitleGroup}>
          <h1>{t('settings.privacy')}</h1>
          <p>{t('settings.privacyDescription')}</p>
        </div>
      </header>
      <section className={styles.groupSection}>
        <div className={styles.card}>
          <div className={styles.row}>
            <SettingLabel
              title={t('settings.telemetryCollection')}
              description={t('settings.telemetryDescription')}
            />
            <div className={styles.control}>
              <Switch
                checked={settings.telemetryEnabled}
                ariaLabel={t('settings.telemetryCollection')}
                onChange={(telemetryEnabled) =>
                  void settingsActions.saveSettings({ telemetryEnabled })
                }
              />
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export default TelemetrySettingsSection
