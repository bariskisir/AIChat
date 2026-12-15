import {
  DEFAULT_SETTINGS,
  SIDEBAR_WIDTH_LIMITS,
  type AppSettings,
  type BootstrapData,
  type Conversation,
  type ConversationSummary,
  type ProviderSnapshot,
  type UpdateStateEvent,
} from '@shared/index'

export type AppPage = 'home' | 'settings'
export type SettingsSection =
  'general' | 'providers' | 'quickModel' | 'window' | 'system' | 'telemetry' | 'about'

export interface AppState {
  initialized: boolean
  page: AppPage
  settingsSection: SettingsSection
  settings: AppSettings
  platform: BootstrapData['platform']
  version: string
  conversations: ConversationSummary[]
  currentConversation: Conversation | null
  providers: ProviderSnapshot
  update: UpdateStateEvent
  conversationsSidebarOpen: boolean
  conversationsSidebarWidth: number
  settingsSidebarCollapsed: boolean
  generatingConversationIds: string[]
  titleGeneratingConversationId: string | null
}

export const clampSidebarWidth = (width: number): number =>
  Math.min(SIDEBAR_WIDTH_LIMITS.max, Math.max(SIDEBAR_WIDTH_LIMITS.min, Math.round(width)))

export const createInitialAppState = (): AppState => ({
  initialized: false,
  page: 'home',
  settingsSection: 'general',
  settings: structuredClone(DEFAULT_SETTINGS),
  platform: 'win32',
  version: '0.0.0',
  conversations: [],
  currentConversation: null,
  providers: {
    providers: [],
    models: [],
    catalogModels: [],
    favorites: [],
    lastUsedModel: null,
    quickModel: null,
    titleGenerationEnabled: true,
  },
  update: { state: 'idle' },
  conversationsSidebarOpen: true,
  conversationsSidebarWidth: SIDEBAR_WIDTH_LIMITS.default,
  settingsSidebarCollapsed: false,
  generatingConversationIds: [],
  titleGeneratingConversationId: null,
})

export class AppStore {
  private state: AppState
  private readonly listeners = new Set<() => void>()

  public constructor(initialState: AppState = createInitialAppState()) {
    this.state = initialState
  }

  public getState = (): AppState => this.state

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  public hydrate(payload: BootstrapData): void {
    if (this.state.initialized) return
    this.update({
      ...this.state,
      initialized: true,
      settings: payload.settings,
      platform: payload.platform,
      version: payload.version,
      conversations: payload.conversations,
      currentConversation: payload.currentConversation,
      providers: payload.providers,
      generatingConversationIds: payload.generatingConversationIds,
      conversationsSidebarOpen: payload.sidebar?.open ?? this.state.conversationsSidebarOpen,
      conversationsSidebarWidth:
        payload.sidebar?.width !== undefined
          ? clampSidebarWidth(payload.sidebar.width)
          : this.state.conversationsSidebarWidth,
    })
  }

  public setPage(page: AppPage): void {
    if (this.state.page === page) return
    this.update({ ...this.state, page })
  }

  public setSettingsSection(settingsSection: SettingsSection): void {
    if (this.state.settingsSection === settingsSection) return
    this.update({ ...this.state, settingsSection })
  }

  public setSettings(settings: AppSettings): void {
    this.update({ ...this.state, settings })
  }

  public addConversationSummary(summary: ConversationSummary): void {
    this.update({
      ...this.state,
      conversations: [
        summary,
        ...this.state.conversations.filter((item) => item.id !== summary.id),
      ],
    })
  }

  public replaceConversationSummary(summary: ConversationSummary): void {
    const exists = this.state.conversations.some((item) => item.id === summary.id)
    this.update({
      ...this.state,
      conversations: exists
        ? this.state.conversations.map((item) => (item.id === summary.id ? summary : item))
        : [summary, ...this.state.conversations],
    })
  }

  public removeConversationSummary(conversationId: string): void {
    this.update({
      ...this.state,
      conversations: this.state.conversations.filter((item) => item.id !== conversationId),
    })
  }

  public setCurrentConversation(currentConversation: Conversation | null): void {
    this.update({ ...this.state, currentConversation })
  }

  public replaceCurrentConversation(currentConversation: Conversation): void {
    if (this.state.currentConversation?.id !== currentConversation.id) return
    this.update({ ...this.state, currentConversation })
  }

  public setProviders(providers: ProviderSnapshot): void {
    this.update({ ...this.state, providers })
  }

  public setUpdateState(update: UpdateStateEvent): void {
    this.update({ ...this.state, update })
  }

  public setConversationsSidebarOpen(conversationsSidebarOpen: boolean): void {
    if (this.state.conversationsSidebarOpen === conversationsSidebarOpen) return
    this.update({ ...this.state, conversationsSidebarOpen })
  }

  public setConversationsSidebarWidth(width: number): void {
    const conversationsSidebarWidth = clampSidebarWidth(width)
    if (this.state.conversationsSidebarWidth === conversationsSidebarWidth) return
    this.update({ ...this.state, conversationsSidebarWidth })
  }

  public setSettingsSidebarCollapsed(settingsSidebarCollapsed: boolean): void {
    if (this.state.settingsSidebarCollapsed === settingsSidebarCollapsed) return
    this.update({ ...this.state, settingsSidebarCollapsed })
  }

  public setConversationGenerating(conversationId: string, generating: boolean): void {
    const remaining = this.state.generatingConversationIds.filter((id) => id !== conversationId)
    this.update({
      ...this.state,
      generatingConversationIds: generating ? [...remaining, conversationId] : remaining,
    })
  }

  public setTitleGeneratingConversationId(titleGeneratingConversationId: string | null): void {
    if (this.state.titleGeneratingConversationId === titleGeneratingConversationId) return
    this.update({ ...this.state, titleGeneratingConversationId })
  }

  private update(next: AppState): void {
    this.state = next
    for (const listener of this.listeners) listener()
  }
}

export const appStore = new AppStore()
