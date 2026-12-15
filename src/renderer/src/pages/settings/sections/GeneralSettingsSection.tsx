import {
  ACCENT_COLORS,
  APP_LOCALES,
  PAGE_ZOOM_LIMITS,
  TIME_FORMATS,
  type AccentColor,
  type AppLocale,
  type ThemeMode,
  type TimeFormat,
} from '@shared/index'
import { Check, Minus, Monitor, Moon, Plus, RotateCcw, Sun } from 'lucide-react'
import type { CSSProperties } from 'react'
import { useSettingsActions } from '@renderer/hooks/useSettingsActions'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { useAppSelector } from '@renderer/state/useAppStore'
import { Button } from '@renderer/ui/Button'
import { Tooltip } from '@renderer/ui/Feedback'
import { SegmentedControl } from '@renderer/ui/SegmentedControl'
import { SelectField } from '@renderer/ui/SelectField'
import { Switch } from '@renderer/ui/Switch'
import SettingLabel from '../components/SettingLabel'
import styles from '../SettingsPage.module.css'

const ACCENT_SWATCH_COLORS: Record<AccentColor, string> = {
  default: '#5f57e6',
  orange: '#e95420',
  bark: '#787859',
  sage: '#657b69',
  olive: '#4b8501',
  viridian: '#03875b',
  'prussian-green': '#308280',
  blue: '#0073e5',
  purple: '#8b5cf6',
  magenta: '#b34cb3',
  red: '#da3450',
}

const ACCENT_LABEL_KEYS: Record<
  AccentColor,
  | 'settings.accentColors.default'
  | 'settings.accentColors.orange'
  | 'settings.accentColors.bark'
  | 'settings.accentColors.sage'
  | 'settings.accentColors.olive'
  | 'settings.accentColors.viridian'
  | 'settings.accentColors.prussianGreen'
  | 'settings.accentColors.blue'
  | 'settings.accentColors.purple'
  | 'settings.accentColors.magenta'
  | 'settings.accentColors.red'
> = {
  default: 'settings.accentColors.default',
  orange: 'settings.accentColors.orange',
  bark: 'settings.accentColors.bark',
  sage: 'settings.accentColors.sage',
  olive: 'settings.accentColors.olive',
  viridian: 'settings.accentColors.viridian',
  'prussian-green': 'settings.accentColors.prussianGreen',
  blue: 'settings.accentColors.blue',
  purple: 'settings.accentColors.purple',
  magenta: 'settings.accentColors.magenta',
  red: 'settings.accentColors.red',
}

const GeneralSettingsSection = (): React.JSX.Element => {
  const settings = useAppSelector((state) => state.settings)
  const settingsActions = useSettingsActions()
  const { t } = useTranslation()

  const changePageZoom = (delta: number): void => {
    const pageZoom = Math.min(
      PAGE_ZOOM_LIMITS.max,
      Math.max(PAGE_ZOOM_LIMITS.min, Number((settings.pageZoom + delta).toFixed(1))),
    )
    void settingsActions.saveSettings({ pageZoom })
  }

  return (
    <>
      <header className={styles.pageHeader}>
        <div className={styles.pageTitleGroup}>
          <h1>{t('settings.general')}</h1>
          <p>{t('settings.generalDescription')}</p>
        </div>
      </header>
      <section className={styles.groupSection}>
        <div className={styles.groupHeader}>
          <h2 className={styles.groupTitle}>{t('settings.display')}</h2>
        </div>
        <div className={styles.card}>
          <div className={styles.row}>
            <SettingLabel
              title={t('settings.theme')}
              description={t('settings.themeDescription')}
            />
            <div className={styles.control}>
              <SegmentedControl
                value={settings.theme}
                options={[
                  {
                    value: 'light',
                    label: (
                      <span className={styles.segmentedOption}>
                        <Sun size={14} />
                        {t('themes.light')}
                      </span>
                    ),
                  },
                  {
                    value: 'dark',
                    label: (
                      <span className={styles.segmentedOption}>
                        <Moon size={14} />
                        {t('themes.dark')}
                      </span>
                    ),
                  },
                  {
                    value: 'system',
                    label: (
                      <span className={styles.segmentedOption}>
                        <Monitor size={14} />
                        {t('themes.system')}
                      </span>
                    ),
                  },
                ]}
                onChange={(theme: ThemeMode) => void settingsActions.saveSettings({ theme })}
              />
            </div>
          </div>
          <div className={styles.rowWrap}>
            <SettingLabel
              title={t('settings.accentColor')}
              description={t('settings.accentColorDescription')}
            />
            <div className={styles.swatchControl}>
              <fieldset aria-label={t('settings.accentColor')} className={styles.colorSwatches}>
                {ACCENT_COLORS.map((color) => {
                  const selected = settings.accentColor === color
                  const hex = ACCENT_SWATCH_COLORS[color]
                  const label = t(ACCENT_LABEL_KEYS[color])
                  return (
                    <Tooltip key={color} title={label}>
                      <button
                        type="button"
                        aria-pressed={selected}
                        aria-label={label}
                        className={`${styles.colorSwatch} ${selected ? styles.colorSwatchSelected : ''}`}
                        style={{ backgroundColor: hex, '--swatch-ring': hex } as CSSProperties}
                        onClick={() => void settingsActions.saveSettings({ accentColor: color })}
                      >
                        {selected && <Check size={12} strokeWidth={2.75} />}
                      </button>
                    </Tooltip>
                  )
                })}
              </fieldset>
            </div>
          </div>
        </div>
      </section>
      <section className={styles.groupSection}>
        <div className={styles.groupHeader}>
          <h2 className={styles.groupTitle}>{t('settings.zoomSettings')}</h2>
        </div>
        <div className={styles.card}>
          <div className={styles.row}>
            <SettingLabel
              title={t('settings.pageZoom')}
              description={t('settings.pageZoomDescription')}
            />
            <div className={styles.control}>
              <div className={styles.stepper}>
                <Tooltip title={t('settings.zoomOut')}>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t('settings.zoomOut')}
                    disabled={settings.pageZoom <= PAGE_ZOOM_LIMITS.min}
                    icon={<Minus size={13} />}
                    onClick={() => changePageZoom(-PAGE_ZOOM_LIMITS.step)}
                  />
                </Tooltip>
                <span className={styles.stepperValue}>{Math.round(settings.pageZoom * 100)}%</span>
                <Tooltip title={t('settings.zoomIn')}>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t('settings.zoomIn')}
                    disabled={settings.pageZoom >= PAGE_ZOOM_LIMITS.max}
                    icon={<Plus size={13} />}
                    onClick={() => changePageZoom(PAGE_ZOOM_LIMITS.step)}
                  />
                </Tooltip>
              </div>
              <Tooltip title={t('settings.resetZoom')}>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={t('settings.resetZoom')}
                  disabled={settings.pageZoom === PAGE_ZOOM_LIMITS.default}
                  icon={<RotateCcw size={13} />}
                  onClick={() =>
                    void settingsActions.saveSettings({ pageZoom: PAGE_ZOOM_LIMITS.default })
                  }
                />
              </Tooltip>
            </div>
          </div>
        </div>
      </section>
      <section className={styles.groupSection}>
        <div className={styles.groupHeader}>
          <h2 className={styles.groupTitle}>{t('settings.general')}</h2>
        </div>
        <div className={styles.card}>
          <div className={styles.row}>
            <SettingLabel
              title={t('settings.interfaceLanguage')}
              description={t('settings.interfaceLanguageDescription')}
            />
            <div className={styles.control}>
              <SelectField
                className={styles.compactControl}
                value={settings.language}
                options={APP_LOCALES.map((locale) => ({
                  value: locale,
                  label: t(`locales.${locale}`),
                }))}
                ariaLabel={t('settings.interfaceLanguage')}
                onChange={(language: AppLocale) => void settingsActions.saveSettings({ language })}
              />
            </div>
          </div>
          <div className={styles.row}>
            <SettingLabel
              title={t('settings.timeFormat')}
              description={t('settings.timeFormatDescription')}
            />
            <div className={styles.control}>
              <SelectField
                className={styles.compactControl}
                value={settings.timeFormat}
                options={TIME_FORMATS.map((timeFormat) => ({
                  value: timeFormat,
                  label: t(`settings.timeFormats.${timeFormat}`),
                }))}
                ariaLabel={t('settings.timeFormat')}
                onChange={(timeFormat: TimeFormat) =>
                  void settingsActions.saveSettings({ timeFormat })
                }
              />
            </div>
          </div>
          <div className={styles.row}>
            <SettingLabel
              title={t('settings.alwaysOnTop')}
              description={t('settings.alwaysOnTopDescription')}
            />
            <div className={styles.control}>
              <Switch
                checked={settings.alwaysOnTop}
                ariaLabel={t('settings.alwaysOnTop')}
                onChange={(alwaysOnTop) => void settingsActions.saveSettings({ alwaysOnTop })}
              />
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export default GeneralSettingsSection
