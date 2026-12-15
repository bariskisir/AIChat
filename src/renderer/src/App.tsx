import { lazy, Suspense, useEffect } from 'react'
import { Download, ExternalLink } from 'lucide-react'
import logoUrl from '../../../build/icon.svg'
import styles from './App.module.css'
import Titlebar from '@renderer/components/app/Titlebar'
import { useAppBootstrap } from '@renderer/hooks/useAppBootstrap'
import { useDesktopActions } from '@renderer/hooks/useDesktopActions'
import { useSettingsActions } from '@renderer/hooks/useSettingsActions'
import { useTheme, ThemeProvider } from '@renderer/hooks/useTheme'
import { useTranslation } from '@renderer/hooks/useTranslation'
import HomePage from '@renderer/pages/home/HomePage'
import { useAppSelector } from '@renderer/state/useAppStore'
import { Button } from '@renderer/ui/Button'
import { Spinner } from '@renderer/ui/Feedback'
import { ToastProvider } from '@renderer/ui/Toast'
import { extractSelectedTextWithKatex } from '@renderer/utils/selection'

const SettingsPage = lazy(() => import('@renderer/pages/settings/SettingsPage'))

const AppContent = (): React.JSX.Element => {
  useAppBootstrap()
  useTheme()
  const initialized = useAppSelector((state) => state.initialized)
  const page = useAppSelector((state) => state.page)
  const update = useAppSelector((state) => state.update)
  const desktopActions = useDesktopActions()
  const settingsActions = useSettingsActions()
  const { t } = useTranslation()

  useEffect(() => {
    const handleCopy = (event: ClipboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return
      const selection = window.getSelection()
      if (!selection || selection.isCollapsed) return
      const extracted = extractSelectedTextWithKatex(selection)
      if (extracted && extracted !== selection.toString()) {
        event.preventDefault()
        event.clipboardData?.setData('text/plain', extracted)
      }
    }
    document.addEventListener('copy', handleCopy)
    return () => document.removeEventListener('copy', handleCopy)
  }, [])

  if (!initialized) {
    return (
      <div className={styles.loadingScreen}>
        <img className={styles.loadingLogo} src={logoUrl} alt="" />
        <span>{t('common.loading')}</span>
      </div>
    )
  }

  return (
    <div className={styles.shell}>
      <Titlebar onSettingsChange={settingsActions.saveSettings} />
      <div className={styles.body}>
        <div className={styles.workspace}>
          <div
            className={`${styles.homePageHost} ${page !== 'home' ? styles.pageHidden : ''}`}
            aria-hidden={page !== 'home'}
          >
            <HomePage />
          </div>
          {page === 'settings' && (
            <Suspense
              fallback={
                <div className={styles.pageSpinner}>
                  <Spinner size={18} />
                </div>
              }
            >
              <SettingsPage />
            </Suspense>
          )}
        </div>
      </div>

      {update.state === 'downloaded' && (
        <div className={styles.updateNotice} role="status">
          <Download size={15} />
          <span>{t('settings.readyToInstall', { version: update.version })}</span>
          <Button size="sm" variant="primary" onClick={() => void desktopActions.installUpdate()}>
            {t('settings.installNow')}
          </Button>
        </div>
      )}

      {update.state === 'available' && update.pageUrl && (
        <div className={styles.updateNotice} role="status">
          <ExternalLink size={15} />
          <span>{t('settings.updateAvailable', { version: update.version })}</span>
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              if (update.pageUrl) void desktopActions.openExternal(update.pageUrl)
            }}
          >
            {t('settings.openDownloadPage')}
          </Button>
        </div>
      )}
    </div>
  )
}

const App = (): React.JSX.Element => (
  <ThemeProvider>
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  </ThemeProvider>
)

export default App
