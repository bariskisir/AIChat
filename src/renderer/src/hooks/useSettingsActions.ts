import { useCallback } from 'react'
import type { AppSettingsPatch } from '@shared/index'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { createLogger } from '@renderer/services/LoggerService'
import SettingsPersistenceQueue from '@renderer/services/SettingsPersistenceQueue'
import { appStore } from '@renderer/state/AppStore'
import { useToast } from '@renderer/ui/Toast'

const logger = createLogger('SettingsActions')
const settingsPersistenceQueue = new SettingsPersistenceQueue()

export const useSettingsActions = () => {
  const { showError } = useToast()
  const { t } = useTranslation()

  const saveSettings = useCallback(
    async (patch: AppSettingsPatch): Promise<void> => {
      try {
        const saved = await settingsPersistenceQueue.enqueue(patch, window.app.saveSettings)
        appStore.setSettings(saved)
        document.documentElement.lang = saved.language
      } catch (error) {
        logger.error('Settings could not be saved.', error)
        showError(t('errors.generic'))
      }
    },
    [showError, t],
  )

  return { saveSettings }
}
