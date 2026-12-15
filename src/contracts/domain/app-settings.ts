export const APP_LOCALES = ['en', 'tr', 'de', 'fr', 'pt', 'zh', 'es', 'ru', 'ja', 'ko'] as const
export const THEME_MODES = ['system', 'light', 'dark'] as const
export const ACCENT_COLORS = [
  'default',
  'orange',
  'bark',
  'sage',
  'olive',
  'viridian',
  'prussian-green',
  'blue',
  'purple',
  'magenta',
  'red',
] as const
export const PAGE_ZOOM_LIMITS = { min: 0.5, max: 2, step: 0.1, default: 1 } as const
export const WINDOW_OPACITY_LIMITS = { min: 0.1, max: 1, step: 0.1, default: 1 } as const
export const TRAY_ICON_PRESETS = ['default', 'bluetooth', 'weather'] as const
export type TrayIconPreset = (typeof TRAY_ICON_PRESETS)[number]
export const TIME_FORMATS = ['24-hour', '12-hour'] as const
export const LOG_LEVELS = ['error', 'warn', 'info', 'debug', 'verbose'] as const

export type AppLocale = (typeof APP_LOCALES)[number]
export type ThemeMode = (typeof THEME_MODES)[number]
export type AccentColor = (typeof ACCENT_COLORS)[number]
export type TimeFormat = (typeof TIME_FORMATS)[number]
export type LogLevel = (typeof LOG_LEVELS)[number]

export interface AppSettings {
  revision: 1
  language: AppLocale
  theme: ThemeMode
  accentColor: AccentColor
  pageZoom: number
  timeFormat: TimeFormat
  alwaysOnTop: boolean
  contentProtection: boolean
  windowOpacity: number
  trayIcon: TrayIconPreset
  showTaskbar: boolean
  showTrayIcon: boolean
  minimizeToTray: boolean
  startMinimized: boolean
  autoUpdate: boolean
  telemetryEnabled: boolean
  logLevel: LogLevel
}

export type AppSettingsPatch = {
  [Key in keyof Omit<AppSettings, 'revision'>]?: AppSettings[Key] | undefined
}

export const DEFAULT_SETTINGS: AppSettings = {
  revision: 1,
  language: 'en',
  theme: 'system',
  accentColor: 'default',
  pageZoom: PAGE_ZOOM_LIMITS.default,
  timeFormat: '24-hour',
  alwaysOnTop: false,
  contentProtection: false,
  windowOpacity: WINDOW_OPACITY_LIMITS.default,
  trayIcon: 'default',
  showTaskbar: true,
  showTrayIcon: false,
  minimizeToTray: false,
  startMinimized: false,
  autoUpdate: true,
  telemetryEnabled: true,
  logLevel: 'info',
}
