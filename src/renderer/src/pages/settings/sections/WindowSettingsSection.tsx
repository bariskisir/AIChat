import { WINDOW_OPACITY_LIMITS, type TrayIconPreset } from '@shared/index'
import { useSettingsActions } from '@renderer/hooks/useSettingsActions'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { useAppSelector } from '@renderer/state/useAppStore'
import { Tooltip } from '@renderer/ui/Feedback'
import { SelectField } from '@renderer/ui/SelectField'
import { Slider } from '@renderer/ui/Slider'
import { Switch } from '@renderer/ui/Switch'
import SettingLabel from '../components/SettingLabel'
import styles from '../SettingsPage.module.css'

const WindowSettingsSection = (): React.JSX.Element => {
  const settings = useAppSelector((state) => state.settings)
  const platform = useAppSelector((state) => state.platform)
  const settingsActions = useSettingsActions()
  const { t } = useTranslation()
  const trayUnavailable = platform === 'linux'
  const unavailableHint = trayUnavailable ? t('settings.trayUnavailable') : ''

  const changeTrayIcon = (showTrayIcon: boolean): void => {
    void settingsActions.saveSettings({
      showTrayIcon,
      ...(showTrayIcon ? {} : { minimizeToTray: false, startMinimized: false }),
    })
  }

  const changeMinimizeToTray = (minimizeToTray: boolean): void => {
    void settingsActions.saveSettings({
      minimizeToTray,
      ...(minimizeToTray ? { showTrayIcon: true } : {}),
    })
  }

  const changeStartMinimized = (startMinimized: boolean): void => {
    void settingsActions.saveSettings({
      startMinimized,
      ...(startMinimized ? { showTrayIcon: true } : {}),
    })
  }

  return (
    <>
      <header className={styles.pageHeader}>
        <div className={styles.pageTitleGroup}>
          <h1>{t('settings.window')}</h1>
          <p>{t('settings.windowDescription')}</p>
        </div>
      </header>
      <section className={styles.groupSection}>
        <div className={styles.groupHeader}>
          <h2 className={styles.groupTitle}>{t('settings.windowSection')}</h2>
        </div>
        <div className={styles.card}>
          <div className={styles.row}>
            <SettingLabel
              title={t('settings.contentProtection')}
              description={t('settings.contentProtectionDescription')}
            />
            <div className={styles.control}>
              <Switch
                checked={settings.contentProtection}
                ariaLabel={t('settings.contentProtection')}
                onChange={(contentProtection) =>
                  void settingsActions.saveSettings({ contentProtection })
                }
              />
            </div>
          </div>
          <div className={styles.row}>
            <SettingLabel
              title={t('settings.windowOpacity')}
              description={t('settings.windowOpacityDescription')}
            />
            <div className={styles.control}>
              <Slider
                min={Math.round(WINDOW_OPACITY_LIMITS.min * 100)}
                max={Math.round(WINDOW_OPACITY_LIMITS.max * 100)}
                step={Math.round(WINDOW_OPACITY_LIMITS.step * 100)}
                value={Math.round(settings.windowOpacity * 100)}
                formatValue={(value) => `${value}%`}
                ariaLabel={t('settings.windowOpacity')}
                onChange={(percent) =>
                  void settingsActions.saveSettings({ windowOpacity: percent / 100 })
                }
              />
            </div>
          </div>
        </div>
      </section>
      <section className={styles.groupSection}>
        <div className={styles.groupHeader}>
          <h2 className={styles.groupTitle}>{t('settings.traySettings')}</h2>
        </div>
        <div className={styles.card}>
          <div className={styles.row}>
            <SettingLabel
              title={t('settings.showTrayIcon')}
              description={t('settings.showTrayIconDescription')}
            />
            <div className={styles.control}>
              <Tooltip title={unavailableHint}>
                <Switch
                  checked={settings.showTrayIcon}
                  disabled={trayUnavailable}
                  ariaLabel={t('settings.showTrayIcon')}
                  onChange={changeTrayIcon}
                />
              </Tooltip>
            </div>
          </div>
          <div className={styles.row}>
            <SettingLabel
              title={t('settings.trayIcon')}
              description={t('settings.trayIconDescription')}
            />
            <div className={styles.control}>
              <SelectField
                className={styles.compactControl}
                value={settings.trayIcon}
                disabled={trayUnavailable || !settings.showTrayIcon}
                ariaLabel={t('settings.trayIcon')}
                options={[
                  { value: 'default', label: t('settings.trayIconDefault') },
                  { value: 'bluetooth', label: t('settings.trayIconBluetooth') },
                  { value: 'weather', label: t('settings.trayIconWeather') },
                ]}
                onChange={(trayIcon: TrayIconPreset) =>
                  void settingsActions.saveSettings({ trayIcon })
                }
              />
            </div>
          </div>
          <div className={styles.row}>
            <SettingLabel
              title={t('settings.minimizeToTray')}
              description={t('settings.minimizeToTrayDescription')}
            />
            <div className={styles.control}>
              <Tooltip title={unavailableHint}>
                <Switch
                  checked={settings.minimizeToTray}
                  disabled={trayUnavailable}
                  ariaLabel={t('settings.minimizeToTray')}
                  onChange={changeMinimizeToTray}
                />
              </Tooltip>
            </div>
          </div>
          <div className={styles.row}>
            <SettingLabel
              title={t('settings.startMinimized')}
              description={t('settings.startMinimizedDescription')}
            />
            <div className={styles.control}>
              <Tooltip title={unavailableHint}>
                <Switch
                  checked={settings.startMinimized}
                  disabled={trayUnavailable}
                  ariaLabel={t('settings.startMinimized')}
                  onChange={changeStartMinimized}
                />
              </Tooltip>
            </div>
          </div>
          <div className={styles.row}>
            <SettingLabel
              title={t('settings.showTaskbar')}
              description={t('settings.showTaskbarDescription')}
            />
            <div className={styles.control}>
              <Tooltip title={unavailableHint}>
                <Switch
                  checked={settings.showTaskbar}
                  disabled={trayUnavailable}
                  ariaLabel={t('settings.showTaskbar')}
                  onChange={(showTaskbar) => void settingsActions.saveSettings({ showTaskbar })}
                />
              </Tooltip>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export default WindowSettingsSection
