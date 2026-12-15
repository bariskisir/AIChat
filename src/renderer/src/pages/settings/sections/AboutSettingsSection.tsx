import { ExternalLink } from 'lucide-react'
import { APP_AUTHOR, APP_AUTHOR_URL, APP_REPO, APP_REPO_URL } from '@shared/index'
import logoUrl from '../../../../../../build/icon.svg'
import { useDesktopActions } from '@renderer/hooks/useDesktopActions'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { useAppSelector } from '@renderer/state/useAppStore'
import { Button } from '@renderer/ui/Button'
import { Tag } from '@renderer/ui/Feedback'
import SettingLabel from '../components/SettingLabel'
import styles from '../SettingsPage.module.css'

const AboutSettingsSection = (): React.JSX.Element => {
  const version = useAppSelector((state) => state.version)
  const desktopActions = useDesktopActions()
  const { t } = useTranslation()

  return (
    <>
      <header className={styles.pageHeader}>
        <div className={styles.pageTitleGroup}>
          <h1>{t('settings.about')}</h1>
          <p>{t('settings.aboutDescription')}</p>
        </div>
      </header>
      <section className={styles.groupSection}>
        <div className={styles.card}>
          <div className={styles.aboutHero}>
            <img className={styles.aboutLogo} src={logoUrl} alt="" />
            <div className={styles.aboutMeta}>
              <div className={styles.aboutTitleRow}>
                <h2>{t('app.name')}</h2>
                <Tag tone="primary">v{version}</Tag>
              </div>
              <p>{t('app.tagline')}</p>
            </div>
          </div>
          <div className={styles.row}>
            <SettingLabel title={t('settings.author')} description={APP_AUTHOR} />
            <div className={styles.control}>
              <Button
                variant="ghost"
                aria-label={t('settings.author')}
                icon={<ExternalLink size={14} />}
                onClick={() => void desktopActions.openExternal(APP_AUTHOR_URL)}
              />
            </div>
          </div>
          <div className={styles.row}>
            <SettingLabel title={t('settings.sourceCode')} description={APP_REPO} />
            <div className={styles.control}>
              <Button
                variant="ghost"
                aria-label={t('settings.sourceCode')}
                icon={<ExternalLink size={14} />}
                onClick={() => void desktopActions.openExternal(APP_REPO_URL)}
              />
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export default AboutSettingsSection
