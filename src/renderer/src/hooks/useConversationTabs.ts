import { useCallback, useEffect } from 'react'
import { useConversationActions } from '@renderer/hooks/useConversationActions'
import { useAppSelector } from '@renderer/state/useAppStore'

export const useConversationTabs = () => {
  const conversations = useAppSelector((state) => state.conversations)
  const currentConversationId = useAppSelector((state) => state.currentConversation?.id ?? null)
  const page = useAppSelector((state) => state.page)
  const conversationActions = useConversationActions()

  const openTab = useCallback(
    (id: string): void => {
      void conversationActions.openConversation(id)
    },
    [conversationActions],
  )

  const deleteTab = useCallback(
    (id: string): void => {
      void conversationActions.deleteConversation(id)
    },
    [conversationActions],
  )

  const renameTab = useCallback(
    (id: string, title: string): Promise<boolean> =>
      conversationActions.renameConversation(id, title),
    [conversationActions],
  )

  const createNewTab = useCallback((): void => {
    void conversationActions.createConversation()
  }, [conversationActions])

  const deleteAllTabs = useCallback((): void => {
    void conversationActions.deleteAllConversations()
  }, [conversationActions])

  const cycleTab = useCallback(
    (direction: 1 | -1): void => {
      const ids = conversations.map((item) => item.id)
      if (ids.length === 0) return
      const index = currentConversationId === null ? -1 : ids.indexOf(currentConversationId)
      const base = index === -1 ? (direction === 1 ? -1 : 0) : index
      const next = ids[(base + direction + ids.length) % ids.length]
      if (next !== undefined && next !== currentConversationId) {
        void conversationActions.openConversation(next)
      }
    },
    [conversationActions, conversations, currentConversationId],
  )

  useEffect(() => {
    if (page !== 'home') return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === 't') {
        event.preventDefault()
        createNewTab()
      } else if (key === 'tab') {
        event.preventDefault()
        cycleTab(event.shiftKey ? -1 : 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [createNewTab, cycleTab, page])

  return { createNewTab, cycleTab, deleteAllTabs, deleteTab, openTab, renameTab }
}
