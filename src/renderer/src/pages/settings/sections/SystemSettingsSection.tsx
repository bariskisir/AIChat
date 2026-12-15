import { ExternalLink, FolderOpen, RefreshCw } from 'lucide-react'
import { LOG_LEVELS, type LogLevel, type UpdateStateEvent } from '@shared/index'
import { useDesktopActions } from '@renderer/hooks/useDesktopActions'
import { useSettingsActions } from '@renderer/hooks/useSettingsActions'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { useAppSelector } from '@renderer/state/useAppStore'
import { Button } from '@renderer/ui/Button'
import { ProgressBar } from '@renderer/ui/Feedback'
import { SelectField } from '@renderer/ui/SelectField'
import { Switch } from '@renderer/ui/Switch'
import SettingLabel from '../components/SettingLabel'
import styles from '../SettingsPage.module.css'

const useUpdateStatus = (update: UpdateStateEvent): string => {
  const { t } = useTranslation()
  if (update.state === 'checking') return t('settings.checking')
  if (update.state === 'available')
    return t('settings.updateAvailable', { version: update.version })
  if (update.state === 'downloading') {
    return t('settings.downloading', { percent: update.percent ?? 0 })
  }
  if (update.state === 'downloaded') {
    return t('settings.readyToInstall', { version: update.version })
  }
  if (update.state === 'error') return t('settings.updateError')
  return t('settings.upToDate')
}

const SystemSettingsSection = (): React.JSX.Element => {
  const settings = useAppSelector((state) => state.settings)
  const version = useAppSelector((state) => state.version)
  const update = useAppSelector((state) => state.update)
  const settingsActions = useSettingsActions()
  const desktopActions = useDesktopActions()
  const updateStatus = useUpdateStatus(update)
  const { t } = useTranslation()

  return (
    <>
      <header className={styles.pageHeader}>
        <div className={styles.pageTitleGroup}>
          <h1>{t('settings.system')}</h1>
          <p>{t('settings.systemDescription')}</p>
        </div>
      </header>
      <section className={styles.groupSection}>
        <div className={styles.groupHeader}>
          <h2 className={styles.groupTitle}>{t('settings.updates')}</h2>
        </div>
        <div className={styles.card}>
          <div className={styles.row}>
            <SettingLabel
              title={t('settings.checkUpdatesOnStartup')}
              description={t('settings.checkUpdatesOnStartupDescription')}
            />
            <div className={styles.control}>
              <Switch
                checked={settings.autoUpdate}
                ariaLabel={t('settings.checkUpdatesOnStartup')}
                onChange={(autoUpdate) => void settingsActions.saveSettings({ autoUpdate })}
              />
            </div>
          </div>
          <div className={`${styles.row} ${styles.updateRow}`}>
            <SettingLabel title={updateStatus} description={t('settings.version', { version })} />
            <div className={styles.control}>
              {update.state === 'downloaded' ? (
                <Button variant="primary" onClick={() => void desktopActions.installUpdate()}>
                  {t('settings.installNow')}
                </Button>
              ) : update.state === 'available' && update.pageUrl ? (
                <Button
                  variant="primary"
                  icon={<ExternalLink size={14} />}
                  onClick={() => {
                    if (update.pageUrl) void desktopActions.openExternal(update.pageUrl)
                  }}
                >
                  {t('settings.openDownloadPage')}
                </Button>
              ) : (
                <Button
                  icon={<RefreshCw size={14} />}
                  loading={update.state === 'checking'}
                  onClick={() => void desktopActions.checkForUpdates()}
                >
                  {t('settings.checkUpdates')}
                </Button>
              )}
            </div>
            {update.state === 'downloading' && <ProgressBar percent={update.percent ?? 0} />}
          </div>
          {update.releaseNotes && (
            <div className={styles.releaseNotes}>
              <strong>{t('settings.releaseNotes')}</strong>
              <pre>{update.releaseNotes}</pre>
            </div>
          )}
        </div>
      </section>
      <section className={styles.groupSection}>
        <div className={styles.groupHeader}>
          <h2 className={styles.groupTitle}>{t('settings.logging')}</h2>
        </div>
        <div className={styles.card}>
          <div className={styles.row}>
            <SettingLabel
              title={t('settings.logLevel')}
              description={t('settings.logLevelDescription')}
            />
            <div className={styles.control}>
              <SelectField
                className={styles.compactControl}
                value={settings.logLevel}
                ariaLabel={t('settings.logLevel')}
                options={LOG_LEVELS.map((level) => ({
                  value: level,
                  label: t(`settings.logLevels.${level}`),
                }))}
                onChange={(logLevel: LogLevel) => void settingsActions.saveSettings({ logLevel })}
              />
            </div>
          </div>
          <div className={styles.row}>
            <SettingLabel
              title={t('settings.logFiles')}
              description={t('settings.logFilesDescription')}
            />
            <div className={styles.control}>
              <Button
                icon={<FolderOpen size={14} />}
                onClick={() => void desktopActions.openLogsDirectory()}
              >
                {t('settings.openLogs')}
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export default SystemSettingsSection
