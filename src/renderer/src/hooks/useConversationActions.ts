import { useCallback } from 'react'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { createLogger } from '@renderer/services/LoggerService'
import { appStore } from '@renderer/state/AppStore'
import { useAppSelector } from '@renderer/state/useAppStore'
import { useToast } from '@renderer/ui/Toast'
import { toConversationSummary } from '@renderer/utils/formatters'
import {
  forgetInFlightConversation,
  getInFlightConversation,
} from '@renderer/utils/inFlightConversations'

const logger = createLogger('ConversationActions')
let selectionRevision = 0

export const useConversationActions = () => {
  const conversations = useAppSelector((state) => state.conversations)
  const currentConversationId = useAppSelector((state) => state.currentConversation?.id ?? null)
  const { showError } = useToast()
  const { t } = useTranslation()

  const openConversation = useCallback(
    async (id: string): Promise<void> => {
      const revision = ++selectionRevision
      try {
        const conversation = await window.app.getConversation(id)
        if (!conversation) {
          forgetInFlightConversation(id)
          appStore.removeConversationSummary(id)
          if (conversations.length === 1) {
            const replacement = await window.app.createConversation()
            appStore.addConversationSummary(toConversationSummary(replacement))
            if (revision === selectionRevision) appStore.setCurrentConversation(replacement)
          } else if (currentConversationId === id) {
            const next = conversations.find((item) => item.id !== id)
            if (next) {
              const loaded = await window.app.getConversation(next.id)
              if (loaded && revision === selectionRevision) {
                appStore.setCurrentConversation(loaded)
              }
            }
          }
          return
        }
        const inFlight = getInFlightConversation(id)
        if (inFlight) {
          if (revision !== selectionRevision) return
          appStore.setCurrentConversation(inFlight)
          void window.app.saveConversation(inFlight).catch((error: unknown) => {
            logger.error('In-flight conversation could not be persisted.', error)
          })
          if (!inFlight.messages.some((item) => item.status === 'streaming')) {
            forgetInFlightConversation(id)
          }
          return
        }
        if (revision === selectionRevision) appStore.setCurrentConversation(conversation)
      } catch (error) {
        if (revision !== selectionRevision) return
        logger.error('Conversation could not be loaded.', error)
        showError(t('errors.generic'))
      }
    },
    [conversations, currentConversationId, showError, t],
  )

  const createConversation = useCallback(async (): Promise<void> => {
    const revision = ++selectionRevision
    try {
      const conversation = await window.app.createConversation()
      appStore.addConversationSummary(toConversationSummary(conversation))
      if (revision === selectionRevision) appStore.setCurrentConversation(conversation)
    } catch (error) {
      logger.error('Conversation workspace could not be created.', error)
      showError(t('errors.generic'))
    }
  }, [showError, t])

  const renameConversation = useCallback(
    async (id: string, title: string): Promise<boolean> => {
      try {
        const conversation = await window.app.renameConversation(id, title)
        appStore.replaceCurrentConversation(conversation)
        appStore.replaceConversationSummary(toConversationSummary(conversation))
        return true
      } catch (error) {
        logger.error('Conversation could not be renamed.', error)
        showError(t('errors.generic'))
        return false
      }
    },
    [showError, t],
  )

  const deleteConversation = useCallback(
    async (id: string): Promise<void> => {
      const revision = ++selectionRevision
      try {
        const result = await window.app.deleteConversation(id)
        if (!result.deleted) return
        appStore.removeConversationSummary(id)
        if (result.replacement) {
          appStore.addConversationSummary(toConversationSummary(result.replacement))
          if (revision === selectionRevision) appStore.setCurrentConversation(result.replacement)
          return
        }

        if (currentConversationId !== id) return
        const remaining = conversations.filter((item) => item.id !== id)
        const nextConversation =
          remaining[0] !== undefined ? await window.app.getConversation(remaining[0].id) : null
        if (nextConversation) {
          if (revision === selectionRevision) appStore.setCurrentConversation(nextConversation)
          return
        }
        const fresh = await window.app.createConversation()
        appStore.addConversationSummary(toConversationSummary(fresh))
        if (revision === selectionRevision) appStore.setCurrentConversation(fresh)
      } catch (error) {
        logger.error('Conversation could not be deleted.', error)
        showError(t('errors.generic'))
      }
    },
    [conversations, currentConversationId, showError, t],
  )

  const deleteAllConversations = useCallback(async (): Promise<void> => {
    try {
      const conversation = await window.app.deleteAllConversations()
      for (const item of conversations) appStore.removeConversationSummary(item.id)
      appStore.addConversationSummary(toConversationSummary(conversation))
      appStore.setCurrentConversation(conversation)
    } catch (error) {
      logger.error('Conversations could not be deleted.', error)
      showError(t('errors.generic'))
    }
  }, [conversations, showError, t])

  return {
    createConversation,
    deleteConversation,
    deleteAllConversations,
    openConversation,
    renameConversation,
  }
}
