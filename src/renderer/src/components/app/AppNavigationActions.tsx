import { Monitor, Moon, Pin, PinOff, Settings, Sun } from 'lucide-react'
import type { AppSettingsPatch, ThemeMode } from '@shared/index'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { appStore } from '@renderer/state/AppStore'
import { useAppSelector } from '@renderer/state/useAppStore'
import { Button } from '@renderer/ui/Button'
import { Tooltip } from '@renderer/ui/Feedback'
import styles from './AppNavigationActions.module.css'

interface AppNavigationActionsProps {
  onSettingsChange: (patch: AppSettingsPatch) => Promise<void>
}

const NEXT_THEME: Record<ThemeMode, ThemeMode> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
}

const AppNavigationActions = ({
  onSettingsChange,
}: AppNavigationActionsProps): React.JSX.Element => {
  const page = useAppSelector((state) => state.page)
  const settings = useAppSelector((state) => state.settings)
  const { t } = useTranslation()
  const iconSize = 16

  const themeIcon = (): React.JSX.Element => {
    if (settings.theme === 'light') return <Sun size={iconSize} />
    if (settings.theme === 'dark') return <Moon size={iconSize} />
    return <Monitor size={iconSize} />
  }

  return (
    <div className={`${styles.container} no-drag`}>
      <Tooltip placement="bottom" title={t('settings.alwaysOnTop')}>
        <Button
          variant="ghost"
          active={settings.alwaysOnTop}
          className={styles.actionButton}
          aria-label={t('settings.alwaysOnTop')}
          icon={settings.alwaysOnTop ? <Pin size={iconSize} /> : <PinOff size={iconSize} />}
          onClick={() => void onSettingsChange({ alwaysOnTop: !settings.alwaysOnTop })}
        />
      </Tooltip>
      <Tooltip placement="bottom" title={t(`themes.${settings.theme}`)}>
        <Button
          variant="ghost"
          className={styles.actionButton}
          aria-label={t(`themes.${settings.theme}`)}
          icon={themeIcon()}
          onClick={() => void onSettingsChange({ theme: NEXT_THEME[settings.theme] })}
        />
      </Tooltip>
      <Tooltip placement="bottom" title={t('nav.settings')}>
        <Button
          variant="ghost"
          active={page === 'settings'}
          className={styles.actionButton}
          aria-label={t('nav.settings')}
          icon={<Settings size={iconSize} />}
          onClick={() => appStore.setPage(page === 'settings' ? 'home' : 'settings')}
        />
      </Tooltip>
    </div>
  )
}

export default AppNavigationActions
