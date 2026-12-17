import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Eraser,
  Image,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  Paperclip,
  Send,
  Square,
} from 'lucide-react'
import {
  estimateTextTokens,
  getProviderReasoningEfforts,
  type ChatAttachment,
  type ChatMessage,
  type ChatRequest,
  type ChatStreamEvent,
  type Conversation,
  type ModelReference,
  type WebSearchMode,
} from '@shared/index'
import { useConversationActions } from '@renderer/hooks/useConversationActions'
import { useInputHistory } from '@renderer/hooks/useInputHistory'
import { shouldHandleInputHistoryNavigation } from '@renderer/hooks/inputHistoryNavigation'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { createLogger } from '@renderer/services/LoggerService'
import { appStore } from '@renderer/state/AppStore'
import { useAppSelector } from '@renderer/state/useAppStore'
import { Button } from '@renderer/ui/Button'
import { Tooltip } from '@renderer/ui/Feedback'
import { ConfirmModal, Modal } from '@renderer/ui/Modal'
import { useToast } from '@renderer/ui/Toast'
import { toConversationSummary } from '@renderer/utils/formatters'
import {
  forgetInFlightConversation,
  getInFlightConversation,
  rememberInFlightConversation,
  trackInFlightConversation,
} from '@renderer/utils/inFlightConversations'
import {
  clampText,
  formatCharacterCount,
  MAX_PASTED_TEXT_CHARACTERS,
  shouldAttachPastedText,
} from '@renderer/utils/largeText'
import {
  finalizeStreamGenerationDuration,
  recordStreamTokenTiming,
  type StreamTiming,
} from '@renderer/utils/tokenSpeed'
import MessageBubble from './MessageBubble'
import ModelSelect, { modelReferenceKey } from './ModelSelect'
import ReasoningControl from './ReasoningControl'
import WebSearchControl from './WebSearchControl'
import styles from './ChatWorkspace.module.css'

const logger = createLogger('ChatWorkspace')
const MAX_ATTACHMENTS = 10
const COMPOSER_MIN_HEIGHT = 48
const COMPOSER_MAX_HEIGHT = 176

interface ActiveRequest {
  messageId: string
  conversationId: string
  imageGeneration?: boolean | undefined
}

const createMessage = (
  role: ChatMessage['role'],
  content: string,
  status: ChatMessage['status'] = 'complete',
): ChatMessage => ({
  id: crypto.randomUUID(),
  role,
  content,
  createdAt: new Date().toISOString(),
  status,
})

const toModelReference = (model: ModelReference): ModelReference => ({
  providerId: model.providerId,
  modelId: model.modelId,
})

const freezeDuration = (item: ChatMessage, generationDurationMs?: number): ChatMessage => {
  const nextGenerationDurationMs = item.generationDurationMs ?? generationDurationMs
  const nextDurationMs =
    item.durationMs ??
    Math.max(0, Date.now() - (item.reasoningStartedAt ?? Date.parse(item.createdAt)))
  if (
    item.durationMs === nextDurationMs &&
    item.generationDurationMs === nextGenerationDurationMs
  ) {
    return item
  }
  return {
    ...item,
    durationMs: nextDurationMs,
    ...(nextGenerationDurationMs !== undefined
      ? { generationDurationMs: nextGenerationDurationMs }
      : {}),
  }
}

interface ChatWorkspaceProps {
  expanded: boolean
  onToggleExpanded: () => void
}

const ChatWorkspace = ({ expanded, onToggleExpanded }: ChatWorkspaceProps): React.JSX.Element => {
  const currentConversation = useAppSelector((state) => state.currentConversation)
  const snapshot = useAppSelector((state) => state.providers)
  const conversationActions = useConversationActions()
  const { showError, showSuccess, showWarning } = useToast()
  const { t } = useTranslation()
  const conversationRef = useRef<Conversation | null>(currentConversation)
  const activeRequests = useRef(new Map<string, ActiveRequest>())
  const streamTimingsRef = useRef(new Map<string, StreamTiming>())
  const backgroundChainsRef = useRef(new Map<string, Promise<void>>())
  const backgroundSaveTimersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const backgroundLoadsRef = useRef(new Map<string, Promise<Conversation | null>>())
  const pendingDeltasRef = useRef(new Map<string, { content: string; reasoning: string }>())
  const deltaFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const timelineRef = useRef<HTMLDivElement>(null)
  const workspaceRef = useRef<HTMLElement>(null)
  const lastMessageCount = useRef(0)
  const userScrolledUpRef = useRef(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const isComposingRef = useRef(false)
  const [draft, setDraft] = useState('')
  const [attachments, setAttachments] = useState<ChatAttachment[]>([])
  const [imageGeneration, setImageGeneration] = useState(false)
  const [alternateTargetId, setAlternateTargetId] = useState<string | null>(null)
  const [alternateModel, setAlternateModel] = useState<ModelReference | null>(null)
  const [regenerateConfirm, setRegenerateConfirm] = useState<{
    history: ChatMessage[]
    model: ModelReference
  } | null>(null)
  const currentConversationId = currentConversation?.id

  const inputHistory = useInputHistory({
    applyDraft: useCallback((text: string) => setDraft(text), []),
  })

  const activeRequestCount = currentConversation?.messages.some(
    (m) => m.status === 'streaming' && m.role === 'assistant',
  )
    ? 1
    : 0

  const syncConversationGeneratingState = useCallback((conversationId: string): void => {
    const generating = [...activeRequests.current.values()].some(
      (request) => request.conversationId === conversationId,
    )
    appStore.setConversationGenerating(conversationId, generating)
  }, [])

  const hasActiveRequest = useCallback(
    (conversationId: string): boolean =>
      [...activeRequests.current.values()].some(
        (request) => request.conversationId === conversationId,
      ),
    [],
  )

  const updateConversation = useCallback(
    (transform: (conversation: Conversation) => Conversation): void => {
      const current = conversationRef.current
      if (!current) return
      const next = { ...transform(current), updatedAt: new Date().toISOString() }
      conversationRef.current = next
      rememberInFlightConversation(next)
      appStore.setCurrentConversation(next)
    },
    [],
  )

  const updateMessage = useCallback(
    (id: string, transform: (message: ChatMessage) => ChatMessage): void => {
      updateConversation((conversation) => ({
        ...conversation,
        messages: conversation.messages.map((item) => (item.id === id ? transform(item) : item)),
      }))
    },
    [updateConversation],
  )

  const flushPendingDeltas = useCallback((): void => {
    deltaFlushTimerRef.current = null
    const pending = pendingDeltasRef.current
    if (pending.size === 0) return
    pendingDeltasRef.current = new Map()
    updateConversation((conversation) => ({
      ...conversation,
      messages: conversation.messages.map((item) => {
        const delta = pending.get(item.id)
        if (!delta) return item
        return {
          ...item,
          content: delta.content ? item.content + delta.content : item.content,
          reasoning: delta.reasoning ? (item.reasoning ?? '') + delta.reasoning : item.reasoning,
          reasoningStartedAt: delta.reasoning
            ? (item.reasoningStartedAt ?? Date.now())
            : item.reasoningStartedAt,
        }
      }),
    }))
  }, [updateConversation])

  const queueStreamDelta = useCallback(
    (messageId: string, delta: { content?: string; reasoning?: string }): void => {
      const current = pendingDeltasRef.current.get(messageId) ?? { content: '', reasoning: '' }
      pendingDeltasRef.current.set(messageId, {
        content: current.content + (delta.content ?? ''),
        reasoning: current.reasoning + (delta.reasoning ?? ''),
      })
      if (deltaFlushTimerRef.current) return
      deltaFlushTimerRef.current = window.setTimeout(() => flushPendingDeltas(), 16)
    },
    [flushPendingDeltas],
  )

  useEffect(() => {
    conversationRef.current = currentConversation
  }, [currentConversation])

  useEffect(() => {
    if (!currentConversationId) return
    setDraft('')
    setAttachments([])
    setImageGeneration(false)
    setAlternateTargetId(null)
    setAlternateModel(null)
    requestAnimationFrame(() => {
      inputRef.current?.focus()
    })
  }, [currentConversationId])

  useEffect(() => {
    const textarea = inputRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(Math.max(textarea.scrollHeight, COMPOSER_MIN_HEIGHT), COMPOSER_MAX_HEIGHT)}px`
  })

  const selectedModelKey = currentConversation?.selectedModel
    ? modelReferenceKey(currentConversation.selectedModel)
    : null

  useEffect(() => {
    if (!selectedModelKey) return
    const timer = window.setTimeout(() => {
      inputRef.current?.focus()
    }, 250)
    return () => window.clearTimeout(timer)
  }, [selectedModelKey])

  useEffect(() => {
    if (!currentConversation) return
    const selectedIsAvailable = snapshot.models.some(
      (model) =>
        model.capabilities.chat &&
        model.providerId === currentConversation.selectedModel?.providerId &&
        model.modelId === currentConversation.selectedModel.modelId,
    )
    if (selectedIsAvailable) return
    const lastUsedIsAvailable = snapshot.models.some(
      (model) =>
        model.capabilities.chat &&
        model.providerId === snapshot.lastUsedModel?.providerId &&
        model.modelId === snapshot.lastUsedModel.modelId,
    )
    const firstChatModel = snapshot.models.find((model) => model.capabilities.chat)
    const nextSelection: ModelReference | null = lastUsedIsAvailable
      ? snapshot.lastUsedModel
      : (firstChatModel ?? null)
    const current = currentConversation.selectedModel
    if (
      current?.providerId === nextSelection?.providerId &&
      current?.modelId === nextSelection?.modelId
    ) {
      return
    }
    const next = { ...currentConversation, selectedModel: nextSelection }
    conversationRef.current = next
    appStore.setCurrentConversation(next)
  }, [currentConversation, snapshot.lastUsedModel, snapshot.models])

  useEffect(() => {
    const el = timelineRef.current
    if (!el) return

    const messageCount = currentConversation?.messages.length ?? 0
    const isNewMessage = messageCount > lastMessageCount.current
    lastMessageCount.current = messageCount

    if (isNewMessage || !userScrolledUpRef.current) {
      const timer = window.setTimeout(() => {
        el.scrollTo({ top: el.scrollHeight, behavior: 'instant' })
      }, 16)
      return () => window.clearTimeout(timer)
    }
  }, [currentConversation?.messages])

  useEffect(() => {
    const el = timelineRef.current
    if (!el || !currentConversation?.id) return
    userScrolledUpRef.current = false
    lastMessageCount.current = 0
    const onScroll = () => {
      const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 60
      userScrolledUpRef.current = !atBottom
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [currentConversation?.id])

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!currentConversation) return
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null
      const persisted = currentConversation
      void window.app
        .saveConversation(persisted)
        .then(() => {
          if (!hasActiveRequest(persisted.id)) forgetInFlightConversation(persisted.id)
        })
        .catch((error: unknown) => {
          logger.error('Chat topic could not be persisted.', error)
        })
    }, 500)
  }, [currentConversation, hasActiveRequest])

  useEffect(() => {
    if (activeRequestCount === 0) return
    const timer = window.setInterval(() => {
      const conversation = conversationRef.current
      if (conversation) {
        void window.app.saveConversation(conversation).catch((error: unknown) => {
          logger.error('Streaming topic checkpoint could not be persisted.', error)
        })
      }
    }, 1_000)
    return () => window.clearInterval(timer)
  }, [activeRequestCount])

  useEffect(() => {
    const applyEventToConversation = (
      conversation: Conversation,
      event: ChatStreamEvent,
      messageId: string,
      generationDurationMs?: number,
    ): Conversation => {
      const mapMessage = (transform: (message: ChatMessage) => ChatMessage): Conversation => ({
        ...conversation,
        messages: conversation.messages.map((item) =>
          item.id === messageId ? transform(item) : item,
        ),
      })
      switch (event.type) {
        case 'searchProgress':
          return mapMessage((item) => {
            const queries = [...(item.searchQueries ?? [])]
            const idx = queries.findIndex((q) => q.query === event.query)
            const entry = {
              query: event.query,
              engine: event.engine,
              count: event.count,
              done: event.done,
            }
            if (idx >= 0) queries[idx] = entry
            else queries.push(entry)
            return { ...item, searchQueries: queries }
          })
        case 'title':
          return { ...conversation, title: event.title, isDefaultTitle: false }
        case 'complete': {
          const target = conversation.messages.find((item) => item.id === messageId)
          if (target && !target.content && !target.reasoning) {
            return {
              ...conversation,
              messages: conversation.messages.filter((item) => item.id !== messageId),
            }
          }
          return mapMessage((item) =>
            freezeDuration({ ...item, status: 'complete' as const }, generationDurationMs),
          )
        }
        case 'error':
          return mapMessage((item) =>
            freezeDuration({
              ...item,
              status: 'error',
              error: event.message || t('chat.requestFailed'),
            }),
          )
        case 'content': {
          const target = conversation.messages.find((item) => item.id === messageId)
          if (!target) return conversation
          return mapMessage((item) => ({
            ...item,
            content: event.replace ? event.delta : item.content + event.delta,
          }))
        }
        case 'reasoning': {
          const target = conversation.messages.find((item) => item.id === messageId)
          if (!target) return conversation
          return mapMessage((item) => ({
            ...item,
            reasoning: (item.reasoning ?? '') + event.delta,
            reasoningStartedAt: item.reasoningStartedAt ?? Date.now(),
          }))
        }
        case 'citations': {
          const filtered = event.citations.filter((c) => {
            const title = c.title.toLowerCase()
            return (
              title !== 'terms of service' && title !== 'learn more' && !title.startsWith('google')
            )
          })
          return mapMessage((item) => ({ ...item, citations: filtered }))
        }
        case 'usage':
          return mapMessage((item) => ({ ...item, usage: event.usage }))
        default:
          return conversation
      }
    }

    const applyToBackgroundConversation = (
      conversationId: string,
      event: ChatStreamEvent,
      messageId: string,
      generationDurationMs?: number,
    ): void => {
      const chains = backgroundChainsRef.current
      const chain = (chains.get(conversationId) ?? Promise.resolve()).then(async () => {
        let loaded = getInFlightConversation(conversationId)
        if (!loaded) {
          const loads = backgroundLoadsRef.current
          const pending =
            loads.get(conversationId) ??
            window.app.getConversation(conversationId).catch(() => null)
          loads.set(conversationId, pending)
          const fromDisk = await pending
          loads.delete(conversationId)
          if (!fromDisk) return
          trackInFlightConversation(fromDisk)
          loaded = fromDisk
        }
        const next = {
          ...applyEventToConversation(loaded, event, messageId, generationDurationMs),
          updatedAt: new Date().toISOString(),
        }
        rememberInFlightConversation(next)
        if (event.type === 'title') {
          appStore.replaceConversationSummary(toConversationSummary(next))
        }
        const timers = backgroundSaveTimersRef.current
        if (event.type === 'complete' || event.type === 'error') {
          const timer = timers.get(conversationId)
          if (timer) window.clearTimeout(timer)
          timers.delete(conversationId)
          void window.app
            .saveConversation(next)
            .then(() => {
              if (!hasActiveRequest(conversationId)) forgetInFlightConversation(conversationId)
            })
            .catch((error: unknown) => {
              logger.error('Background topic could not be persisted.', error)
            })
          return
        }
        if (
          event.type === 'searchProgress' ||
          event.type === 'citations' ||
          event.type === 'usage'
        ) {
          void window.app.saveConversation(next).catch((error: unknown) => {
            logger.error('Background topic could not be persisted.', error)
          })
          return
        }
        const existing = timers.get(conversationId)
        if (existing) window.clearTimeout(existing)
        timers.set(
          conversationId,
          window.setTimeout(() => {
            timers.delete(conversationId)
            const latest = getInFlightConversation(conversationId)
            if (!latest) return
            void window.app.saveConversation(latest).catch((error: unknown) => {
              logger.error('Background topic could not be persisted.', error)
            })
          }, 300),
        )
      })
      chains.set(
        conversationId,
        chain.catch((error: unknown) => {
          logger.error('Background stream could not be applied.', error)
        }),
      )
    }

    const unsubscribe = window.app.onChatStream((event) => {
      if (event.type === 'status' && event.status === 'generating-title') {
        if (event.conversationId) appStore.setTitleGeneratingConversationId(event.conversationId)
        return
      }
      if (event.type === 'status' && event.status === 'title-done') {
        appStore.setTitleGeneratingConversationId(null)
        return
      }
      if (event.type === 'title') {
        appStore.setTitleGeneratingConversationId(null)
        const conversationId = event.conversationId ?? currentConversation?.id
        if (conversationId) {
          appStore.replaceConversationSummary({
            ...toConversationSummary({
              id: conversationId,
              title: event.title,
              isDefaultTitle: false,
              updatedAt: new Date().toISOString(),
            } as Conversation),
            id: conversationId,
          })
          if (conversationRef.current?.id === conversationId) {
            updateConversation((conversation) => ({
              ...conversation,
              title: event.title,
              isDefaultTitle: false,
            }))
          } else {
            const inFlight = getInFlightConversation(conversationId)
            if (inFlight) {
              rememberInFlightConversation({
                ...inFlight,
                title: event.title,
                isDefaultTitle: false,
              })
            }
          }
        }
        return
      }
      const resumedBatch: ActiveRequest | undefined =
        'assistantMessageId' in event && event.conversationId && event.assistantMessageId
          ? { conversationId: event.conversationId, messageId: event.assistantMessageId }
          : undefined
      const active = activeRequests.current.get(event.requestId) ?? resumedBatch
      if (!active) return
      if (event.type === 'status') {
        return
      }
      if (
        !active.imageGeneration &&
        ((event.type === 'content' && !event.replace && event.delta.length > 0) ||
          (event.type === 'reasoning' && event.delta.length > 0))
      ) {
        const timings = streamTimingsRef.current
        timings.set(
          active.messageId,
          recordStreamTokenTiming(timings.get(active.messageId), performance.now()),
        )
      }
      let generationDurationMs: number | undefined
      if (event.type === 'complete' || event.type === 'error') {
        flushPendingDeltas()
        activeRequests.current.delete(event.requestId)
        syncConversationGeneratingState(active.conversationId)
        const timing = streamTimingsRef.current.get(active.messageId)
        streamTimingsRef.current.delete(active.messageId)
        if (event.type === 'complete') {
          generationDurationMs = finalizeStreamGenerationDuration(timing)
        }
      }
      if (conversationRef.current?.id !== active.conversationId) {
        applyToBackgroundConversation(
          active.conversationId,
          event,
          active.messageId,
          generationDurationMs,
        )
        return
      }
      if (event.type === 'searchProgress') {
        updateMessage(active.messageId, (item) => {
          const queries = [...(item.searchQueries ?? [])]
          const idx = queries.findIndex((q) => q.query === event.query)
          const entry = {
            query: event.query,
            engine: event.engine,
            count: event.count,
            done: event.done,
          }
          if (idx >= 0) queries[idx] = entry
          else queries.push(entry)
          return { ...item, searchQueries: queries }
        })
        return
      }
      if (event.type === 'complete') {
        updateConversation((conversation) => {
          const target = conversation.messages.find((item) => item.id === active.messageId)
          if (target && !target.content && !target.reasoning) {
            return {
              ...conversation,
              messages: conversation.messages.filter((item) => item.id !== active.messageId),
            }
          }
          return {
            ...conversation,
            messages: conversation.messages.map((item) =>
              item.id === active.messageId
                ? freezeDuration({ ...item, status: 'complete' as const }, generationDurationMs)
                : item,
            ),
          }
        })
        return
      }
      if (event.type === 'error') {
        logger.error('Provider request failed.', event.message)
        updateMessage(active.messageId, (item) =>
          freezeDuration({
            ...item,
            status: 'error',
            error: event.message || t('chat.requestFailed'),
          }),
        )
        return
      }
      if (event.type === 'content') {
        if (event.replace) {
          flushPendingDeltas()
          updateMessage(active.messageId, (item) => ({ ...item, content: event.delta }))
        } else {
          queueStreamDelta(active.messageId, { content: event.delta })
        }
      } else if (event.type === 'reasoning') {
        queueStreamDelta(active.messageId, { reasoning: event.delta })
      } else if (event.type === 'citations') {
        const filtered = event.citations.filter((c) => {
          const title = c.title.toLowerCase()
          return (
            title !== 'terms of service' && title !== 'learn more' && !title.startsWith('google')
          )
        })
        updateMessage(active.messageId, (item) => ({ ...item, citations: filtered }))
      } else if (event.type === 'usage') {
        updateMessage(active.messageId, (item) => ({ ...item, usage: event.usage }))
      }
    })
    return () => {
      unsubscribe()
      if (deltaFlushTimerRef.current) window.clearTimeout(deltaFlushTimerRef.current)
      deltaFlushTimerRef.current = null
    }
  }, [
    currentConversation?.id,
    flushPendingDeltas,
    hasActiveRequest,
    queueStreamDelta,
    syncConversationGeneratingState,
    t,
    updateMessage,
    updateConversation,
  ])

  const selectedModel = currentConversation?.selectedModel ?? snapshot.lastUsedModel
  const selectedModelRef = useRef(selectedModel)
  selectedModelRef.current = selectedModel
  const selectedDescriptor = snapshot.models.find(
    (model) =>
      selectedModel !== null &&
      model.providerId === selectedModel.providerId &&
      model.modelId === selectedModel.modelId,
  )
  const imageDescriptor = snapshot.models.find(
    (model) =>
      model.capabilities.imageGeneration &&
      selectedModel !== null &&
      model.providerId === selectedModel.providerId,
  )
  const selectedProvider = snapshot.providers.find(
    (provider) => provider.id === selectedDescriptor?.providerId,
  )
  const reasoningOptions = getProviderReasoningEfforts(
    selectedProvider?.type,
    selectedDescriptor?.reasoningEfforts,
  )
  const activeReasoningEffort = reasoningOptions.includes(
    currentConversation?.reasoningEffort ?? 'default',
  )
    ? (currentConversation?.reasoningEffort ?? 'default')
    : 'default'
  const modelNames = useMemo(
    () => new Map(snapshot.models.map((model) => [modelReferenceKey(model), model.name])),
    [snapshot.models],
  )
  const providerNames = useMemo(
    () => new Map(snapshot.providers.map((provider) => [provider.id, provider.name])),
    [snapshot.providers],
  )
  const visibleMessages = (currentConversation?.messages ?? []).filter(
    (item) => item.role === 'user' || item.role === 'assistant',
  )
  const timelineGroups: ChatMessage[][] = []
  for (const item of visibleMessages) {
    const previousGroup = timelineGroups.at(-1)
    if (item.role === 'assistant' && previousGroup?.at(-1)?.role === 'assistant')
      previousGroup.push(item)
    else timelineGroups.push([item])
  }

  const selectModel = async (model: ModelReference | null): Promise<void> => {
    updateConversation((conversation) => ({ ...conversation, selectedModel: model }))
    setImageGeneration(false)
    if (!model) return
    try {
      appStore.setProviders(await window.app.setLastUsedModel(model))
    } catch (error) {
      logger.error('Last-used chat model could not be saved.', error)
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

  const selectWebSearch = (value: WebSearchMode): void => {
    updateConversation((conversation) => ({
      ...conversation,
      searchMode: value,
      lastSearchEngine: value === 'off' ? conversation.lastSearchEngine : value,
    }))
  }

  const selectWebSearchFallback = (value: boolean): void => {
    updateConversation((conversation) => ({ ...conversation, useWebSearchFallback: value }))
  }

  const selectAttachments = async (): Promise<void> => {
    const conversation = conversationRef.current
    if (!conversation) return
    try {
      const selected = await window.app.selectAttachments(conversation.id)
      if (selected.length === 0) return
      setAttachments((items) => [...items, ...selected].slice(0, MAX_ATTACHMENTS))
    } catch (error) {
      logger.error('Attachments could not be prepared.', error)
      showError(t('chat.attachmentFailed'))
    }
  }

  const attachPastedText = async (text: string): Promise<void> => {
    const conversation = conversationRef.current
    if (!conversation) return
    if (attachments.length >= MAX_ATTACHMENTS) {
      showWarning(t('chat.attachmentLimitReached', { count: MAX_ATTACHMENTS }))
      return
    }
    const clamped = clampText(text, MAX_PASTED_TEXT_CHARACTERS)
    try {
      const attachment = await window.app.createTextAttachment(conversation.id, clamped)
      setAttachments((items) => [...items, attachment].slice(0, MAX_ATTACHMENTS))
      showSuccess(
        t('chat.pastedTextAttached', { characters: formatCharacterCount(clamped.length) }),
      )
      if (clamped.length < text.length) {
        showWarning(
          t('chat.pastedTextTruncated', {
            characters: formatCharacterCount(MAX_PASTED_TEXT_CHARACTERS),
          }),
        )
      }
    } catch (error) {
      logger.error('Pasted text could not be attached.', error)
      showError(t('chat.attachmentFailed'))
    }
  }

  const startCompletion = async (
    history: ChatMessage[],
    model: ModelReference,
    useImageGeneration: boolean,
    displayedHistory: ChatMessage[] = history,
  ): Promise<void> => {
    const conversation = conversationRef.current
    if (!conversation) return
    const requestDescriptor = snapshot.models.find(
      (item) => item.providerId === model.providerId && item.modelId === model.modelId,
    )
    const requestProvider = snapshot.providers.find((item) => item.id === model.providerId)
    const requestReasoningOptions = getProviderReasoningEfforts(
      requestProvider?.type,
      requestDescriptor?.reasoningEfforts,
    )
    const requestReasoningEffort = requestReasoningOptions.includes(conversation.reasoningEffort)
      ? conversation.reasoningEffort
      : 'default'
    const assistant = { ...createMessage('assistant', '', 'streaming'), model }
    updateConversation((value) => ({ ...value, messages: [...displayedHistory, assistant] }))
    if (conversationRef.current) trackInFlightConversation(conversationRef.current)
    const requestId = crypto.randomUUID()
    activeRequests.current.set(requestId, {
      messageId: assistant.id,
      conversationId: conversation.id,
      imageGeneration: useImageGeneration,
    })
    appStore.setConversationGenerating(conversation.id, true)
    const request: ChatRequest = {
      requestId,
      conversationId: conversation.id,
      assistantMessageId: assistant.id,
      model,
      messages: history,
      searchMode: conversation.searchMode,
      useWebSearchFallback: conversation.useWebSearchFallback,
      reasoningEffort: requestReasoningEffort,
      imageGeneration: useImageGeneration,
    }
    void window.app.startChat(request).catch((error: unknown) => {
      logger.error('Chat request could not be started.', error)
      activeRequests.current.delete(requestId)
      streamTimingsRef.current.delete(assistant.id)
      syncConversationGeneratingState(conversation.id)
      updateMessage(assistant.id, (item) =>
        freezeDuration({
          ...item,
          status: 'error',
          error: t('chat.requestFailed'),
        }),
      )
    })
  }

  const sendDraft = async (): Promise<void> => {
    const conversation = conversationRef.current
    const content = draft.trim()
    if (!conversation || (!content && attachments.length === 0) || activeRequestCount > 0) return
    const model =
      imageGeneration && imageDescriptor ? toModelReference(imageDescriptor) : selectedModel
    if (!model) {
      showWarning(t('chat.selectModelFirst'))
      return
    }
    const user = {
      ...createMessage('user', content),
      tokenCount: estimateTextTokens(
        [content, ...attachments.map((attachment) => attachment.extractedText ?? '')].join('\n'),
      ),
      ...(attachments.length ? { attachments } : {}),
    }
    const history = [...conversation.messages, user]
    setDraft('')
    setAttachments([])
    inputHistory.saveHistory(content)
    await startCompletion(history, model, imageGeneration)
  }

  const stopAll = useCallback(async (): Promise<void> => {
    flushPendingDeltas()
    const entries = [...activeRequests.current.entries()]
    activeRequests.current.clear()
    const generationDurations = new Map(
      entries.map(([, active]) => {
        const timing = streamTimingsRef.current.get(active.messageId)
        streamTimingsRef.current.delete(active.messageId)
        return [active.messageId, finalizeStreamGenerationDuration(timing)] as const
      }),
    )
    const conversationIds = [...new Set(entries.map(([, active]) => active.conversationId))]
    conversationIds.forEach(syncConversationGeneratingState)
    await Promise.all(entries.map(([requestId]) => window.app.stopChat(requestId)))
    updateConversation((conversation) => ({
      ...conversation,
      messages: conversation.messages.map((item) =>
        entries.some(([, active]) => active.messageId === item.id)
          ? freezeDuration(
              { ...item, status: 'stopped' as const },
              generationDurations.get(item.id),
            )
          : item,
      ),
    }))
  }, [flushPendingDeltas, syncConversationGeneratingState, updateConversation])

  useEffect(() => {
    const workspace = workspaceRef.current
    if (!workspace || activeRequestCount === 0) return

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      void stopAll()
    }

    workspace.addEventListener('keydown', onKeyDown)
    return () => workspace.removeEventListener('keydown', onKeyDown)
  }, [activeRequestCount, stopAll])

  const regenerate = (messageId: string): void => {
    const conversation = conversationRef.current
    if (!conversation) return
    const index = conversation.messages.findIndex((item) => item.id === messageId)
    const target = conversation.messages[index]
    if (index < 0 || !target?.model) return
    setRegenerateConfirm({
      history: conversation.messages.slice(0, index),
      model: target.model,
    })
  }

  const editMessage = (messageId: string): void => {
    const conversation = conversationRef.current
    if (!conversation) return
    const index = conversation.messages.findIndex((item) => item.id === messageId)
    const target = conversation.messages[index]
    if (target?.role !== 'user') return
    setDraft(target.content)
    setAttachments(target.attachments ?? [])
    updateConversation((value) => ({ ...value, messages: value.messages.slice(0, index) }))
  }

  const createBranch = async (messageId: string): Promise<void> => {
    const conversation = conversationRef.current
    if (!conversation) return
    const index = conversation.messages.findIndex((item) => item.id === messageId)
    if (index < 0) return
    try {
      const created = await window.app.createConversation()
      const branch = await window.app.saveConversation({
        ...created,
        title: `${conversation.title} · ${t('chat.branch')}`.slice(0, 200),
        isDefaultTitle: false,
        messages: conversation.messages.slice(0, index + 1),
        selectedModel: conversation.selectedModel,
        searchMode: conversation.searchMode,
        lastSearchEngine: conversation.lastSearchEngine,
        useWebSearchFallback: conversation.useWebSearchFallback,
        reasoningEffort: conversation.reasoningEffort,
      })
      appStore.addConversationSummary(toConversationSummary(branch))
      appStore.setCurrentConversation(branch)
    } catch (error) {
      logger.error('Chat branch could not be created.', error)
      showError(t('errors.generic'))
    }
  }

  const openAlternateModel = (messageId: string): void => {
    setAlternateTargetId(messageId)
    setAlternateModel(selectedModelRef.current)
  }

  const applyAlternateModel = (): void => {
    const conversation = conversationRef.current
    if (!conversation || !alternateTargetId || !alternateModel) return
    const index = conversation.messages.findIndex((item) => item.id === alternateTargetId)
    if (index < 0) return
    void startCompletion(
      conversation.messages.slice(0, index),
      alternateModel,
      false,
      conversation.messages.slice(0, index + 1),
    )
    setAlternateTargetId(null)
    setAlternateModel(null)
  }

  const renderMessage = (item: ChatMessage): React.JSX.Element => (
    <MessageBubble
      key={item.id}
      message={item}
      expanded={expanded}
      modelLabel={
        item.model
          ? `${modelNames.get(modelReferenceKey(item.model)) ?? item.model.modelId} | ${providerNames.get(item.model.providerId) ?? item.model.providerId}`
          : ''
      }
      onEdit={() => editMessage(item.id)}
      onRegenerate={() => regenerate(item.id)}
      onAnotherModel={() => openAlternateModel(item.id)}
      onDelete={() =>
        updateConversation((conversation) => {
          const remaining = conversation.messages.filter(
            (messageItem) => messageItem.id !== item.id,
          )
          if (remaining.length > 0) return { ...conversation, messages: remaining }
          return { ...conversation, messages: [createMessage('assistant', '', 'complete')] }
        })
      }
      onBranch={() => void createBranch(item.id)}
    />
  )

  if (!currentConversation) return <div className={styles.empty}>{t('chat.noTopic')}</div>

  return (
    <section ref={workspaceRef} className={styles.workspace}>
      <header className={styles.topbar}>
        <div className={`${styles.topbarContent} ${expanded ? '' : styles.centeredTopbar}`}>
          <ModelSelect
            className={styles.modelSelect ?? ''}
            models={snapshot.models}
            providers={snapshot.providers}
            value={selectedModel}
            onChange={(model) => void selectModel(model)}
            onFavorite={(model, favorite) => void toggleFavorite(model, favorite)}
          />
          <span className={styles.topbarSpacer} />
          <Tooltip title={expanded ? t('chat.collapseDialog') : t('chat.expandDialog')}>
            <Button
              variant="ghost"
              aria-label={expanded ? t('chat.collapseDialog') : t('chat.expandDialog')}
              icon={expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              onClick={onToggleExpanded}
            />
          </Tooltip>
        </div>
      </header>
      <div
        ref={timelineRef}
        className={`${styles.timeline} ${expanded ? '' : styles.centeredTimeline}`}
      >
        {visibleMessages.length === 0 ? (
          <div className={styles.welcome}>
            <div>
              <MessageSquarePlus size={26} />
            </div>
            <h2>{t('chat.welcome')}</h2>
            <p>
              {snapshot.models.length === 0
                ? t('chat.configureProvider')
                : t('chat.startConversation')}
            </p>
          </div>
        ) : (
          timelineGroups.map((group) => {
            const first = group[0]
            if (!first) return null
            return group.length > 1 ? (
              <div className={styles.parallel} key={group.map((item) => item.id).join(':')}>
                {group.map(renderMessage)}
              </div>
            ) : (
              renderMessage(first)
            )
          })
        )}
      </div>
      <div className={`${styles.composerWrap} ${expanded ? '' : styles.centeredComposer}`}>
        {attachments.length > 0 && (
          <div className={styles.draftChips}>
            {attachments.map((attachment) => (
              <span key={attachment.id}>
                {attachment.name}
                {attachment.kind === 'text' && attachment.extractedText ? (
                  <em className={styles.chipMeta}>
                    {t('chat.attachmentCharacters', {
                      characters: formatCharacterCount(attachment.extractedText.length),
                    })}
                  </em>
                ) : null}
                <button
                  type="button"
                  aria-label={t('common.delete')}
                  onClick={() =>
                    setAttachments((items) => items.filter((item) => item.id !== attachment.id))
                  }
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        <textarea
          ref={inputRef}
          className={styles.input}
          value={draft}
          rows={2}
          placeholder={t('chat.placeholder')}
          onChange={(event) => setDraft(event.target.value)}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData('text/plain')
            if (!shouldAttachPastedText(pasted)) return
            event.preventDefault()
            void attachPastedText(pasted)
          }}
          onCompositionStart={() => {
            isComposingRef.current = true
          }}
          onCompositionEnd={() => {
            isComposingRef.current = false
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.keyCode === 229 || isComposingRef.current) {
              return
            }
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              void sendDraft()
              return
            }

            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
            const textArea = inputRef.current
            const isAllSelected =
              !!textArea &&
              textArea.selectionStart === 0 &&
              textArea.selectionEnd === textArea.value.length
            const isCursorAtEnd = !!textArea && textArea.selectionEnd === textArea.value.length
            if (
              !shouldHandleInputHistoryNavigation({
                isAllSelected,
                isComposing: isComposingRef.current,
                isCursorAtEnd,
                key: event.key,
                text: draft,
              })
            ) {
              return
            }
            event.preventDefault()
            if (inputHistory.navigateHistory(event.key === 'ArrowUp' ? 'up' : 'down', draft)) {
              requestAnimationFrame(() => {
                const area = inputRef.current
                if (area) {
                  const position = area.value.length
                  area.setSelectionRange(position, position)
                }
              })
            }
          }}
        />
        <div className={styles.tools}>
          <Tooltip title={t('conversations.newConversation')}>
            <Button
              variant="ghost"
              aria-label={t('conversations.newConversation')}
              icon={<MessageSquarePlus size={17} />}
              onClick={() => void conversationActions.createConversation()}
            />
          </Tooltip>
          <Tooltip title={t('chat.attachment')}>
            <Button
              variant="ghost"
              aria-label={t('chat.attachment')}
              icon={<Paperclip size={17} />}
              onClick={() => void selectAttachments()}
            />
          </Tooltip>
          {selectedDescriptor && reasoningOptions.length > 0 && (
            <ReasoningControl
              options={reasoningOptions}
              value={activeReasoningEffort}
              onChange={(reasoningEffort) =>
                updateConversation((conversation) => ({ ...conversation, reasoningEffort }))
              }
            />
          )}
          <WebSearchControl
            value={currentConversation.searchMode}
            onChange={selectWebSearch}
            useWebSearchFallback={currentConversation.useWebSearchFallback}
            onWebSearchFallbackChange={selectWebSearchFallback}
          />
          {imageDescriptor && (
            <Tooltip title={t('chat.imageGeneration')}>
              <Button
                variant="ghost"
                active={imageGeneration}
                aria-label={t('chat.imageGeneration')}
                aria-pressed={imageGeneration}
                icon={<Image size={17} />}
                onClick={() => setImageGeneration((value) => !value)}
              />
            </Tooltip>
          )}
          <Tooltip title={t('chat.clearTopic')}>
            <Button
              variant="ghost"
              aria-label={t('chat.clearTopic')}
              icon={<Eraser size={17} />}
              onClick={() =>
                updateConversation((conversation) => ({ ...conversation, messages: [] }))
              }
            />
          </Tooltip>
          <span className={styles.toolSpacer} />
          {activeRequestCount > 0 ? (
            <Tooltip title={t('chat.stop')}>
              <Button
                variant="ghost"
                className={`${styles.sendButton} ${styles.stopButton}`}
                aria-label={t('chat.stop')}
                icon={<Square size={17} fill="currentColor" />}
                onClick={() => void stopAll()}
              />
            </Tooltip>
          ) : (
            <Tooltip title={t('chat.send')}>
              <Button
                variant="ghost"
                className={styles.sendButton}
                aria-label={t('chat.send')}
                icon={<Send size={21} />}
                disabled={!draft.trim() && attachments.length === 0}
                onClick={() => void sendDraft()}
              />
            </Tooltip>
          )}
        </div>
      </div>
      <Modal
        title={t('chat.anotherModel')}
        open={alternateTargetId !== null}
        onClose={() => {
          setAlternateTargetId(null)
          setAlternateModel(null)
        }}
        footer={
          <>
            <Button
              onClick={() => {
                setAlternateTargetId(null)
                setAlternateModel(null)
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              disabled={alternateModel === null}
              onClick={applyAlternateModel}
            >
              {t('common.apply')}
            </Button>
          </>
        }
      >
        <ModelSelect
          className={styles.modalModelSelect ?? ''}
          models={snapshot.models}
          providers={snapshot.providers}
          value={alternateModel}
          onChange={setAlternateModel}
          onFavorite={(model, favorite) => void toggleFavorite(model, favorite)}
        />
      </Modal>
      <ConfirmModal
        open={regenerateConfirm !== null}
        title={t('chat.regenerateTitle')}
        description={t('chat.regenerateDescription')}
        confirmLabel={t('chat.regenerate')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setRegenerateConfirm(null)}
        onConfirm={() => {
          const target = regenerateConfirm
          setRegenerateConfirm(null)
          if (target) void startCompletion(target.history, target.model, false)
        }}
      />
    </section>
  )
}

export default ChatWorkspace
