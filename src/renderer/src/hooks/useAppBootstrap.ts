import { useEffect, useRef } from 'react'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { createLogger } from '@renderer/services/LoggerService'
import { appStore } from '@renderer/state/AppStore'
import { useAppSelector } from '@renderer/state/useAppStore'
import { useToast } from '@renderer/ui/Toast'

const logger = createLogger('AppInit')

export const useAppBootstrap = (): void => {
  const initialized = useAppSelector((state) => state.initialized)
  const sidebarOpen = useAppSelector((state) => state.conversationsSidebarOpen)
  const sidebarWidth = useAppSelector((state) => state.conversationsSidebarWidth)
  const { showError } = useToast()
  const { t } = useTranslation()
  const toastRef = useRef({ showError, t })

  useEffect(() => {
    toastRef.current = { showError, t }
  }, [showError, t])

  useEffect(() => {
    if (!initialized) return
    void window.app
      .setSidebarState({ open: sidebarOpen, width: sidebarWidth })
      .catch((error: unknown) => {
        logger.warn('Conversation sidebar state could not be persisted.', error)
      })
  }, [initialized, sidebarOpen, sidebarWidth])

  useEffect(() => {
    let active = true
    const cleanup = [
      window.app.onUpdateState((event) => appStore.setUpdateState(event)),
      window.app.onSettingsOpenRequested(() => appStore.setPage('settings')),
    ]

    void window.app
      .bootstrap()
      .then((payload) => {
        if (!active) return
        appStore.hydrate(payload)
        document.documentElement.lang = payload.settings.language
      })
      .catch((error: unknown) => {
        logger.error('Renderer bootstrap failed.', error)
        toastRef.current.showError(toastRef.current.t('errors.generic'))
      })

    return () => {
      active = false
      cleanup.forEach((unsubscribe) => {
        unsubscribe()
      })
    }
  }, [])
}
