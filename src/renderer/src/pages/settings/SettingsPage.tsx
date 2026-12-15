import {
  AppWindow,
  Info,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  Server,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { appStore } from '@renderer/state/AppStore'
import type { SettingsSection } from '@renderer/state/AppStore'
import { useAppSelector } from '@renderer/state/useAppStore'
import { Tooltip } from '@renderer/ui/Feedback'
import AboutSettingsSection from './sections/AboutSettingsSection'
import GeneralSettingsSection from './sections/GeneralSettingsSection'
import ProviderSettingsSection from './sections/ProviderSettingsSection'
import QuickModelSettingsSection from './sections/QuickModelSettingsSection'
import SystemSettingsSection from './sections/SystemSettingsSection'
import TelemetrySettingsSection from './sections/TelemetrySettingsSection'
import WindowSettingsSection from './sections/WindowSettingsSection'
import styles from './SettingsPage.module.css'

interface NavItem {
  key: SettingsSection
  label: string
  icon: React.JSX.Element
  badge?: string
  dot?: boolean
}

const SettingsPage = (): React.JSX.Element => {
  const section = useAppSelector((state) => state.settingsSection)
  const sidebarCollapsed = useAppSelector((state) => state.settingsSidebarCollapsed)
  const providerCount = useAppSelector((state) => state.providers.providers.length)
  const update = useAppSelector((state) => state.update)
  const version = useAppSelector((state) => state.version)
  const { t } = useTranslation()

  const hasUpdateBadge = update.state === 'available' || update.state === 'downloaded'

  const primaryItems: NavItem[] = [
    { key: 'general', label: t('settings.general'), icon: <Settings2 size={16} /> },
    {
      key: 'providers',
      label: t('providers.title'),
      icon: <Server size={16} />,
      badge: String(providerCount),
    },
    { key: 'quickModel', label: t('models.quickModel'), icon: <Layers size={16} /> },
  ]

  const secondaryItems: NavItem[] = [
    { key: 'window', label: t('settings.window'), icon: <AppWindow size={16} /> },
    {
      key: 'system',
      label: t('settings.system'),
      icon: <SlidersHorizontal size={16} />,
      dot: hasUpdateBadge,
    },
    { key: 'telemetry', label: t('settings.privacy'), icon: <ShieldCheck size={16} /> },
    { key: 'about', label: t('settings.about'), icon: <Info size={16} /> },
  ]

  const renderSection = (): React.JSX.Element => {
    if (section === 'providers') return <ProviderSettingsSection />
    if (section === 'quickModel') return <QuickModelSettingsSection />
    if (section === 'window') return <WindowSettingsSection />
    if (section === 'system') return <SystemSettingsSection />
    if (section === 'telemetry') return <TelemetrySettingsSection />
    if (section === 'about') return <AboutSettingsSection />
    return <GeneralSettingsSection />
  }

  const renderNavItem = (item: NavItem): React.JSX.Element => {
    const active = section === item.key
    const button = (
      <button
        type="button"
        key={item.key}
        aria-current={active ? 'page' : undefined}
        aria-label={item.label}
        className={`${styles.navItem} ${active ? styles.navItemActive : ''} ${
          sidebarCollapsed ? styles.navItemCollapsed : ''
        }`}
        onClick={() => appStore.setSettingsSection(item.key)}
      >
        <span className={styles.navIcon}>{item.icon}</span>
        {!sidebarCollapsed && <span className={styles.navLabel}>{item.label}</span>}
        {!sidebarCollapsed && item.badge !== undefined && (
          <span className={styles.navBadge}>{item.badge}</span>
        )}
        {item.dot && (
          <span
            className={`${styles.navDot} ${sidebarCollapsed ? styles.navDotCompact : ''}`}
            aria-hidden="true"
          />
        )}
      </button>
    )

    if (sidebarCollapsed) {
      return (
        <Tooltip key={item.key} placement="right" title={item.label}>
          {button}
        </Tooltip>
      )
    }
    return button
  }

  return (
    <main className={styles.shell}>
      <aside
        className={`${styles.sidebar} ${sidebarCollapsed ? styles.sidebarCollapsed : ''}`}
        aria-label={t('settings.title')}
      >
        <nav className={styles.navGroups}>
          <div className={styles.navGroup}>{primaryItems.map(renderNavItem)}</div>
          <hr className={styles.navDivider} />
          <div className={styles.navGroup}>{secondaryItems.map(renderNavItem)}</div>
        </nav>
        <div
          className={`${styles.sidebarFooterRow} ${
            sidebarCollapsed ? styles.sidebarFooterCollapsed : ''
          }`}
        >
          {!sidebarCollapsed && (
            <button
              type="button"
              className={styles.sidebarFooter}
              onClick={() => appStore.setSettingsSection('about')}
            >
              <span>{t('app.name')}</span>
              <span className={styles.sidebarVersion}>v{version}</span>
            </button>
          )}
          <Tooltip
            placement={sidebarCollapsed ? 'right' : 'top'}
            title={t(sidebarCollapsed ? 'sidebar.showSidebar' : 'sidebar.hideSidebar')}
          >
            <button
              type="button"
              className={styles.sidebarCollapseButton}
              aria-label={t(sidebarCollapsed ? 'sidebar.showSidebar' : 'sidebar.hideSidebar')}
              aria-expanded={!sidebarCollapsed}
              onClick={() => appStore.setSettingsSidebarCollapsed(!sidebarCollapsed)}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
            </button>
          </Tooltip>
        </div>
      </aside>
      <div className={styles.viewport}>
        <div className={styles.content}>{renderSection()}</div>
      </div>
    </main>
  )
}

export default SettingsPage
