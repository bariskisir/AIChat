import type { ThemeMode } from '@shared/index'
import {
  createContext,
  type PropsWithChildren,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { createLogger } from '@renderer/services/LoggerService'
import { useAppSelector } from '@renderer/state/useAppStore'

type ResolvedTheme = Exclude<ThemeMode, 'system'>

interface ThemeContextValue {
  theme: ResolvedTheme
  configuredTheme: ThemeMode
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark',
  configuredTheme: 'system',
})
const logger = createLogger('ThemeProvider')

const getSystemTheme = (): ResolvedTheme =>
  window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'

export const ThemeProvider = ({ children }: PropsWithChildren): React.JSX.Element => {
  const configuredTheme = useAppSelector((state) => state.settings.theme)
  const accentColor = useAppSelector((state) => state.settings.accentColor)
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme)

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (event: MediaQueryListEvent): void =>
      setSystemTheme(event.matches ? 'dark' : 'light')
    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [])

  const theme = configuredTheme === 'system' ? systemTheme : configuredTheme

  useEffect(() => {
    document.body.setAttribute('theme-mode', theme)
    document.documentElement.style.colorScheme = theme
    void window.app.setTheme(theme).catch((error: unknown) => {
      logger.warn('Native title-bar theme could not be synchronized.', error)
    })
  }, [theme])

  useEffect(() => {
    document.body.setAttribute('accent-color', accentColor)
  }, [accentColor])

  const value = useMemo(() => ({ theme, configuredTheme }), [theme, configuredTheme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export const useTheme = (): ThemeContextValue => useContext(ThemeContext)
