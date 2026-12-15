import type { AppSettingsPatch } from '@shared/index'
import { PanelLeftClose, PanelRightClose } from 'lucide-react'
import logoUrl from '../../../../../build/icon.svg'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { appStore } from '@renderer/state/AppStore'
import { useAppSelector } from '@renderer/state/useAppStore'
import { Button } from '@renderer/ui/Button'
import { Tooltip } from '@renderer/ui/Feedback'
import AppNavigationActions from './AppNavigationActions'
import WindowControls from './WindowControls'
import styles from './Titlebar.module.css'

interface TitlebarProps {
  onSettingsChange: (patch: AppSettingsPatch) => Promise<void>
}

const Titlebar = ({ onSettingsChange }: TitlebarProps): React.JSX.Element => {
  const page = useAppSelector((state) => state.page)
  const sidebarOpen = useAppSelector((state) => state.conversationsSidebarOpen)
  const platform = useAppSelector((state) => state.platform)
  const { t } = useTranslation()

  return (
    <header
      className={`${styles.container} ${platform === 'darwin' ? styles.nativeWindowControls : ''} drag-region`}
    >
      <div className={`${styles.topActions} no-drag`}>
        <Tooltip placement="bottom" title={t('app.name')}>
          <Button
            variant="ghost"
            className={styles.titleButton}
            aria-label={t('app.name')}
            icon={<img className={styles.titleLogo} src={logoUrl} alt="" />}
            onClick={() => appStore.setPage('home')}
          />
        </Tooltip>
        {page === 'home' && (
          <Tooltip
            placement="bottom"
            title={t(sidebarOpen ? 'sidebar.hideSidebar' : 'sidebar.showSidebar')}
          >
            <Button
              variant="ghost"
              className={styles.titleButton}
              aria-label={t(sidebarOpen ? 'sidebar.hideSidebar' : 'sidebar.showSidebar')}
              icon={sidebarOpen ? <PanelLeftClose size={18} /> : <PanelRightClose size={18} />}
              onClick={() => appStore.setConversationsSidebarOpen(!sidebarOpen)}
            />
          </Tooltip>
        )}
      </div>
      <div className={styles.rightActions}>
        <AppNavigationActions onSettingsChange={onSettingsChange} />
        <WindowControls />
      </div>
    </header>
  )
}

export default Titlebar
