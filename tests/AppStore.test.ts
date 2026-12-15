import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SETTINGS,
  SIDEBAR_WIDTH_LIMITS,
  type BootstrapData,
  type Conversation,
} from '@shared/index'
import { AppStore, clampSidebarWidth } from '../src/renderer/src/state/AppStore'

const conversation = (id: string, title = 'New Conversation'): Conversation => ({
  revision: 1,
  id,
  title,
  isDefaultTitle: title === 'New Conversation',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  messages: [],
  selectedModel: null,
  searchMode: 'off',
  lastSearchEngine: 'google',
  useWebSearchFallback: true,
  reasoningEffort: 'off',
})

const providers: BootstrapData['providers'] = {
  providers: [],
  models: [],
  catalogModels: [],
  favorites: [],
  lastUsedModel: null,
  quickModel: null,
  titleGenerationEnabled: true,
}

const bootstrap = (overrides: Partial<BootstrapData> = {}): BootstrapData => ({
  settings: { ...DEFAULT_SETTINGS, theme: 'light' },
  conversations: [conversation('00000000-0000-4000-8000-000000000001')],
  currentConversation: conversation('00000000-0000-4000-8000-000000000001'),
  providers,
  generatingConversationIds: [],
  sidebar: null,
  platform: 'linux',
  version: '1.0.0',
  ...overrides,
})

describe('AppStore', () => {
  it('hydrates application state once', () => {
    const store = new AppStore()
    store.hydrate(bootstrap({ sidebar: { open: false, width: 300 } }))
    store.hydrate(bootstrap({ version: '2.0.0' }))

    const state = store.getState()
    expect(state.initialized).toBe(true)
    expect(state.settings.theme).toBe('light')
    expect(state.version).toBe('1.0.0')
    expect(state.conversationsSidebarOpen).toBe(false)
    expect(state.conversationsSidebarWidth).toBe(300)
  })

  it('keeps the default sidebar state when no window state was persisted', () => {
    const store = new AppStore()
    store.hydrate(bootstrap())

    expect(store.getState().conversationsSidebarOpen).toBe(true)
    expect(store.getState().conversationsSidebarWidth).toBe(SIDEBAR_WIDTH_LIMITS.default)
  })

  it('clamps sidebar widths to the supported range', () => {
    expect(clampSidebarWidth(SIDEBAR_WIDTH_LIMITS.min - 20)).toBe(SIDEBAR_WIDTH_LIMITS.min)
    expect(clampSidebarWidth(SIDEBAR_WIDTH_LIMITS.max + 20)).toBe(SIDEBAR_WIDTH_LIMITS.max)
    expect(clampSidebarWidth(233.7)).toBe(234)

    const store = new AppStore()
    store.setConversationsSidebarWidth(SIDEBAR_WIDTH_LIMITS.max + 100)
    expect(store.getState().conversationsSidebarWidth).toBe(SIDEBAR_WIDTH_LIMITS.max)
  })

  it('changes page and settings section', () => {
    const store = new AppStore()
    store.setPage('settings')
    store.setSettingsSection('system')

    expect(store.getState().page).toBe('settings')
    expect(store.getState().settingsSection).toBe('system')
  })

  it('tracks title generation animation by conversation identifier', () => {
    const store = new AppStore()
    store.setTitleGeneratingConversationId('id')
    expect(store.getState().titleGeneratingConversationId).toBe('id')

    store.setTitleGeneratingConversationId(null)
    expect(store.getState().titleGeneratingConversationId).toBeNull()
  })

  it('tracks provider activity independently for multiple conversations', () => {
    const store = new AppStore()
    store.setConversationGenerating('first', true)
    store.setConversationGenerating('second', true)

    expect(store.getState().generatingConversationIds).toEqual(['first', 'second'])

    store.setConversationGenerating('first', false)
    expect(store.getState().generatingConversationIds).toEqual(['second'])
  })

  it('replaces persisted settings', () => {
    const store = new AppStore()
    store.setSettings({ ...DEFAULT_SETTINGS, logLevel: 'debug' })

    expect(store.getState().settings.logLevel).toBe('debug')
  })

  it('adds, replaces, and removes conversation summaries', () => {
    const store = new AppStore()
    const first = conversation('00000000-0000-4000-8000-000000000001')
    store.addConversationSummary(first)
    store.replaceConversationSummary({ ...first, title: 'Renamed', isDefaultTitle: false })

    expect(store.getState().conversations[0]?.title).toBe('Renamed')

    store.removeConversationSummary(first.id)
    expect(store.getState().conversations).toHaveLength(0)
  })

  it('updates only the active conversation document', () => {
    const store = new AppStore()
    const first = conversation('00000000-0000-4000-8000-000000000001')
    store.setCurrentConversation(first)
    store.replaceCurrentConversation(conversation('00000000-0000-4000-8000-000000000002', 'Other'))

    expect(store.getState().currentConversation?.title).toBe('New Conversation')

    store.replaceCurrentConversation({ ...first, title: 'Renamed', isDefaultTitle: false })
    expect(store.getState().currentConversation?.title).toBe('Renamed')
  })

  it('updates sidebar visibility and updater state', () => {
    const store = new AppStore()
    store.setConversationsSidebarOpen(false)
    store.setUpdateState({ state: 'available', version: '1.1.0' })

    expect(store.getState().conversationsSidebarOpen).toBe(false)
    expect(store.getState().update).toEqual({ state: 'available', version: '1.1.0' })
  })

  it('notifies subscribers about changed snapshots only', () => {
    const store = new AppStore()
    let calls = 0
    const unsubscribe = store.subscribe(() => {
      calls += 1
    })

    store.setPage('settings')
    store.setPage('settings')
    expect(calls).toBe(1)

    unsubscribe()
    store.setPage('home')
    expect(calls).toBe(1)
  })
})
