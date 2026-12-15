import type { ModelReference } from '@shared/index'
import ModelSelect from '@renderer/components/chat/ModelSelect'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { createLogger } from '@renderer/services/LoggerService'
import { appStore } from '@renderer/state/AppStore'
import { useAppSelector } from '@renderer/state/useAppStore'
import { Switch } from '@renderer/ui/Switch'
import { useToast } from '@renderer/ui/Toast'
import SettingLabel from '../components/SettingLabel'
import styles from '../SettingsPage.module.css'

const logger = createLogger('QuickModelSettings')

const QuickModelSettingsSection = (): React.JSX.Element => {
  const snapshot = useAppSelector((state) => state.providers)
  const { showError } = useToast()
  const { t } = useTranslation()

  const saveQuickModel = async (quickModel: ModelReference | null): Promise<void> => {
    try {
      appStore.setProviders(await window.app.setQuickModel(quickModel))
    } catch (error) {
      logger.error('Quick Model could not be saved.', error)
      showError(t('errors.generic'))
    }
  }

  const saveTitleGeneration = async (enabled: boolean): Promise<void> => {
    try {
      appStore.setProviders(await window.app.setTitleGenerationEnabled(enabled))
    } catch (error) {
      logger.error('Title generation preference could not be saved.', error)
      showError(t('errors.generic'))
    }
  }

  const toggleFavorite = async (model: ModelReference, favorite: boolean): Promise<void> => {
    try {
      appStore.setProviders(await window.app.setFavoriteModel(model, favorite))
    } catch (error) {
      logger.error('Favorite model could not be changed.', error)
      showError(t('errors.generic'))
    }
  }

  return (
    <>
      <header className={styles.pageHeader}>
        <div className={styles.pageTitleGroup}>
          <h1>{t('models.title')}</h1>
          <p>{t('models.description')}</p>
        </div>
      </header>
      <section className={styles.groupSection}>
        <div className={styles.card}>
          <div className={styles.row}>
            <SettingLabel
              title={t('models.quickModel')}
              description={t('models.quickDescription')}
            />
            <div className={styles.control}>
              <ModelSelect
                className={styles.wideControl ?? ''}
                models={snapshot.models}
                providers={snapshot.providers}
                value={snapshot.quickModel}
                allowClear
                onChange={(value) => void saveQuickModel(value)}
                onFavorite={(model, favorite) => void toggleFavorite(model, favorite)}
              />
            </div>
          </div>
          <div className={styles.row}>
            <SettingLabel
              title={t('models.titleGeneration')}
              description={t('models.titleGenerationDescription')}
            />
            <div className={styles.control}>
              <Switch
                checked={snapshot.titleGenerationEnabled}
                ariaLabel={t('models.titleGeneration')}
                onChange={(enabled) => void saveTitleGeneration(enabled)}
              />
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export default QuickModelSettingsSection
