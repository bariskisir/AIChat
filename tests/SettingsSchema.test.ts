import { describe, expect, it } from 'vitest'
import {
  parsePersistedSettings,
  settingsPatchSchema,
  settingsSchema,
} from '@main/config/settings.schema'
import { DEFAULT_SETTINGS } from '@shared/index'

describe('parsePersistedSettings', () => {
  it('returns defaults for missing data', () => {
    expect(parsePersistedSettings(null)).toEqual(DEFAULT_SETTINGS)
  })

  it('preserves valid generic preferences', () => {
    const result = parsePersistedSettings({
      ...DEFAULT_SETTINGS,
      theme: 'dark',
      language: 'tr',
      accentColor: 'orange',
      pageZoom: 1.2,
    })
    expect(result).toMatchObject({
      theme: 'dark',
      language: 'tr',
      accentColor: 'orange',
      pageZoom: 1.2,
    })
  })

  it('drops obsolete feature settings', () => {
    const result = parsePersistedSettings({
      ...DEFAULT_SETTINGS,
      navbarPosition: 'left',
      removedProvider: 'legacy',
      removedFeatureEnabled: true,
    })
    expect(result).toEqual(DEFAULT_SETTINGS)
    expect(result).not.toHaveProperty('navbarPosition')
    expect(result).not.toHaveProperty('removedProvider')
    expect(result).not.toHaveProperty('removedFeatureEnabled')
  })

  it('falls back safely when a generic preference is invalid', () => {
    expect(parsePersistedSettings({ ...DEFAULT_SETTINGS, theme: 'neon' })).toEqual(DEFAULT_SETTINGS)
  })
})

describe('settingsSchema', () => {
  it('accepts the complete default settings document', () => {
    expect(settingsSchema.parse(DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS)
  })

  it('requires the tray icon when close-to-tray is enabled', () => {
    const result = settingsSchema.safeParse({
      ...DEFAULT_SETTINGS,
      showTrayIcon: false,
      minimizeToTray: true,
    })
    expect(result.success).toBe(false)
  })

  it('requires the tray icon when minimized startup is enabled', () => {
    const result = settingsSchema.safeParse({
      ...DEFAULT_SETTINGS,
      showTrayIcon: false,
      startMinimized: true,
    })
    expect(result.success).toBe(false)
  })

  it('accepts minimized startup together with a tray icon', () => {
    const result = settingsSchema.safeParse({
      ...DEFAULT_SETTINGS,
      showTrayIcon: true,
      startMinimized: true,
    })
    expect(result.success).toBe(true)
  })

  it('accepts hiding both the taskbar entry and the tray icon', () => {
    const result = settingsSchema.safeParse({
      ...DEFAULT_SETTINGS,
      showTaskbar: false,
      showTrayIcon: false,
    })
    expect(result.success).toBe(true)
  })

  it('accepts the taskbar alone when the tray icon is disabled', () => {
    const result = settingsSchema.safeParse({
      ...DEFAULT_SETTINGS,
      showTaskbar: true,
      showTrayIcon: false,
    })
    expect(result.success).toBe(true)
  })
})

describe('settingsPatchSchema', () => {
  it('accepts a non-empty generic patch', () => {
    expect(settingsPatchSchema.parse({ theme: 'light' })).toEqual({ theme: 'light' })
    expect(settingsPatchSchema.parse({ accentColor: 'blue' })).toEqual({ accentColor: 'blue' })
    expect(settingsPatchSchema.parse({ telemetryEnabled: false })).toEqual({
      telemetryEnabled: false,
    })
    expect(settingsPatchSchema.parse({ startMinimized: true })).toEqual({ startMinimized: true })
  })

  it('rejects empty and unknown-only patches', () => {
    expect(settingsPatchSchema.safeParse({}).success).toBe(false)
    expect(settingsPatchSchema.safeParse({ removedFeature: true }).success).toBe(false)
  })
})
