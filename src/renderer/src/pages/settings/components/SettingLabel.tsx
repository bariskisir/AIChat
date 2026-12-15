import type { PropsWithChildren } from 'react'
import styles from '../SettingsPage.module.css'

interface SettingLabelProps extends PropsWithChildren {
  title: string
  description?: string | undefined
}

const SettingLabel = ({ title, description, children }: SettingLabelProps): React.JSX.Element => (
  <div className={styles.settingLabel}>
    <strong>{title}</strong>
    {description && <span>{description}</span>}
    {children}
  </div>
)

export default SettingLabel
