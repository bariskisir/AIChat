import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { SIDEBAR_WIDTH_LIMITS, type ConversationSummary } from '@shared/index'
import { useConversationActions } from '@renderer/hooks/useConversationActions'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { appStore } from '@renderer/state/AppStore'
import { useAppSelector } from '@renderer/state/useAppStore'
import { Button } from '@renderer/ui/Button'
import { FloatingMenu, type MenuItem } from '@renderer/ui/DropdownMenu'
import { Tooltip } from '@renderer/ui/Feedback'
import { TextField } from '@renderer/ui/Fields'
import { Modal } from '@renderer/ui/Modal'
import styles from './ConversationsSidebar.module.css'

const PAGE_SIZE = 50

const ConversationsSidebar = (): React.JSX.Element => {
  const conversations = useAppSelector((state) => state.conversations)
  const currentConversation = useAppSelector((state) => state.currentConversation)
  const page = useAppSelector((state) => state.page)
  const sidebarOpen = useAppSelector((state) => state.conversationsSidebarOpen)
  const sidebarWidth = useAppSelector((state) => state.conversationsSidebarWidth)
  const generatingConversationIds = useAppSelector((state) => state.generatingConversationIds)
  const titleGeneratingConversationId = useAppSelector(
    (state) => state.titleGeneratingConversationId,
  )
  const actions = useConversationActions()
  const { t } = useTranslation()
  const [renameTarget, setRenameTarget] = useState<ConversationSummary | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [deletingAll, setDeletingAll] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [dragWidth, setDragWidth] = useState<number | null>(null)
  const [menu, setMenu] = useState<{
    anchor: { x: number; y: number }
    items: MenuItem[]
  } | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const lastConversationIdRef = useRef<string | null>(null)
  const lastScrollKeyRef = useRef('')
  const resizeCleanupRef = useRef<(() => void) | null>(null)

  const pageCount = Math.max(1, Math.ceil(conversations.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, pageCount)
  const pageStart = (safePage - 1) * PAGE_SIZE
  const visibleConversations = useMemo(
    () => conversations.slice(pageStart, pageStart + PAGE_SIZE),
    [conversations, pageStart],
  )

  useEffect(() => {
    setCurrentPage((value) => Math.min(value, pageCount))
  }, [pageCount])

  useEffect(() => {
    const currentId = currentConversation?.id ?? null
    if (currentId === lastConversationIdRef.current) return
    lastConversationIdRef.current = currentId
    if (!currentId) return
    const index = conversations.findIndex((item) => item.id === currentId)
    if (index >= 0) setCurrentPage(Math.floor(index / PAGE_SIZE) + 1)
  }, [currentConversation, conversations])

  useEffect(() => {
    const scrollKey = `${currentConversation?.id ?? ''}:${safePage}`
    if (scrollKey === lastScrollKeyRef.current) return
    lastScrollKeyRef.current = scrollKey
    if (!currentConversation) return
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  })

  useEffect(() => {
    const fitWidth = (): void => {
      const maxFit = Math.max(SIDEBAR_WIDTH_LIMITS.min, window.innerWidth - 260)
      const clamped = Math.min(Math.max(sidebarWidth, SIDEBAR_WIDTH_LIMITS.min), maxFit)
      if (clamped !== sidebarWidth) appStore.setConversationsSidebarWidth(clamped)
    }
    fitWidth()
    window.addEventListener('resize', fitWidth)
    return () => window.removeEventListener('resize', fitWidth)
  }, [sidebarWidth])

  useEffect(() => () => resizeCleanupRef.current?.(), [])

  useEffect(() => {
    if (!sidebarOpen || page !== 'home') return
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      if (conversations.length === 0) return
      const target = event.target
      if (
        target instanceof HTMLElement &&
        target.closest('input, textarea, [contenteditable="true"], [role="dialog"], [role="menu"]')
      ) {
        return
      }
      event.preventDefault()
      const currentIndex = currentConversation
        ? conversations.findIndex((item) => item.id === currentConversation.id)
        : -1
      const nextIndex =
        event.key === 'ArrowDown'
          ? (currentIndex + 1) % conversations.length
          : (currentIndex - 1 + conversations.length) % conversations.length
      const item = conversations[nextIndex]
      if (item) void actions.openConversation(item.id)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [actions, conversations, currentConversation, page, sidebarOpen])

  const onlyEmptyConversation =
    conversations.length === 1 &&
    conversations[0]?.id === currentConversation?.id &&
    currentConversation?.messages.length === 0

  const displayTitle = (item: ConversationSummary): string =>
    item.isDefaultTitle ? t('conversations.newConversation') : item.title

  const beginRename = (item: ConversationSummary): void => {
    setRenameTarget(item)
    setRenameValue(displayTitle(item))
  }

  const commitRename = async (): Promise<void> => {
    if (!renameTarget || !renameValue.trim()) return
    setRenaming(true)
    const renamed = await actions.renameConversation(renameTarget.id, renameValue.trim())
    setRenaming(false)
    if (renamed) setRenameTarget(null)
  }

  const deleteAllConversations = async (): Promise<void> => {
    if (deletingAll) return
    setDeletingAll(true)
    try {
      await actions.deleteAllConversations()
    } finally {
      setDeletingAll(false)
    }
  }

  const openConversationMenu = (event: React.MouseEvent, item: ConversationSummary): void => {
    event.preventDefault()
    setMenu({
      anchor: { x: event.clientX, y: event.clientY },
      items: [
        {
          key: 'rename',
          icon: <Pencil size={14} />,
          label: t('common.rename'),
          onSelect: () => beginRename(item),
        },
        {
          key: 'delete',
          icon: <Trash2 size={14} />,
          label: t('common.delete'),
          danger: true,
          dividerBefore: true,
          disabled: onlyEmptyConversation,
          onSelect: () => void actions.deleteConversation(item.id),
        },
      ],
    })
  }

  const displayWidth = dragWidth ?? sidebarWidth

  const clampWidth = (raw: number): number => {
    const viewportMax = Math.max(SIDEBAR_WIDTH_LIMITS.min, window.innerWidth - 260)
    const upper = Math.min(SIDEBAR_WIDTH_LIMITS.max, viewportMax)
    return Math.min(upper, Math.max(SIDEBAR_WIDTH_LIMITS.min, Math.round(raw)))
  }

  const beginResize = (event: React.PointerEvent<HTMLButtonElement>): void => {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    const startX = event.clientX
    const startWidth = displayWidth
    let latestWidth = startWidth
    setDragWidth(startWidth)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'

    const move = (pointerEvent: PointerEvent): void => {
      latestWidth = clampWidth(startWidth + (pointerEvent.clientX - startX))
      setDragWidth(latestWidth)
    }

    const cleanup = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      resizeCleanupRef.current = null
    }

    const stop = (): void => {
      cleanup()
      setDragWidth(null)
      appStore.setConversationsSidebarWidth(latestWidth)
    }

    resizeCleanupRef.current = cleanup
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }

  const goToPage = (nextPage: number): void => {
    setCurrentPage(nextPage)
    listRef.current?.scrollTo({ top: 0 })
  }

  return (
    <>
      <aside
        className={`${styles.container} ${sidebarOpen ? '' : styles.collapsed} ${dragWidth !== null ? styles.resizing : ''}`}
        style={{
          width: sidebarOpen ? `${displayWidth}px` : 0,
          flexBasis: sidebarOpen ? `${displayWidth}px` : 0,
        }}
        aria-hidden={!sidebarOpen}
      >
        {sidebarOpen && (
          <>
            <header className={styles.header}>
              <span>{t('nav.conversations')}</span>
              <div className={styles.headerActions}>
                <Tooltip title={t('conversations.deleteAll')}>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t('conversations.deleteAll')}
                    disabled={deletingAll || conversations.length === 0 || onlyEmptyConversation}
                    icon={<Trash2 size={15} />}
                    onClick={() => void deleteAllConversations()}
                  />
                </Tooltip>
                <Tooltip title={t('conversations.newConversation')}>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t('conversations.newConversation')}
                    icon={<Plus size={15} />}
                    onClick={() => void actions.createConversation()}
                  />
                </Tooltip>
              </div>
            </header>

            <div
              className={styles.scrollArea}
              ref={listRef}
              role="listbox"
              aria-label={t('nav.conversations')}
            >
              {conversations.length === 0 ? (
                <div className={styles.emptyWrap}>{t('conversations.emptyTitle')}</div>
              ) : (
                <div className={styles.list}>
                  {visibleConversations.map((item) => {
                    const active = currentConversation?.id === item.id
                    return (
                      <div
                        key={item.id}
                        role="option"
                        aria-selected={active}
                        data-active={active}
                        tabIndex={0}
                        className={`${styles.item} ${active ? styles.active : ''}`}
                        onContextMenu={(event) => openConversationMenu(event, item)}
                      >
                        <button
                          type="button"
                          className={styles.openButton}
                          onClick={() => void actions.openConversation(item.id)}
                        >
                          <span className={styles.itemBody}>
                            <span
                              className={`${styles.itemTitle} ${
                                titleGeneratingConversationId === item.id ||
                                generatingConversationIds.includes(item.id)
                                  ? styles.generatingTitle
                                  : ''
                              }`}
                            >
                              {displayTitle(item)}
                            </span>
                          </span>
                        </button>
                        <Tooltip title={t('common.delete')}>
                          <Button
                            className={styles.deleteButton}
                            variant="ghost"
                            size="sm"
                            aria-label={t('common.delete')}
                            disabled={onlyEmptyConversation}
                            icon={<Trash2 size={13} />}
                            onClick={() => void actions.deleteConversation(item.id)}
                          />
                        </Tooltip>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {pageCount > 1 && (
              <footer className={styles.pagination}>
                <Tooltip title={t('conversations.previousPage')}>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t('conversations.previousPage')}
                    disabled={safePage <= 1}
                    icon={<ChevronLeft size={15} />}
                    onClick={() => goToPage(safePage - 1)}
                  />
                </Tooltip>
                <span className={styles.pageStatus}>
                  {t('conversations.pageStatus', { page: safePage, pages: pageCount })}
                </span>
                <Tooltip title={t('conversations.nextPage')}>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t('conversations.nextPage')}
                    disabled={safePage >= pageCount}
                    icon={<ChevronRight size={15} />}
                    onClick={() => goToPage(safePage + 1)}
                  />
                </Tooltip>
              </footer>
            )}

            <button
              type="button"
              aria-label={t('sidebar.resize')}
              className={`${styles.resizeHandle} ${dragWidth !== null ? styles.resizeHandleActive : ''}`}
              onPointerDown={beginResize}
              onDoubleClick={() =>
                appStore.setConversationsSidebarWidth(SIDEBAR_WIDTH_LIMITS.default)
              }
              onKeyDown={(event) => {
                if (event.key === 'ArrowLeft') {
                  event.preventDefault()
                  appStore.setConversationsSidebarWidth(displayWidth - 12)
                } else if (event.key === 'ArrowRight') {
                  event.preventDefault()
                  appStore.setConversationsSidebarWidth(displayWidth + 12)
                }
              }}
            />
          </>
        )}
      </aside>

      <FloatingMenu
        open={menu !== null}
        anchor={menu?.anchor ?? null}
        items={menu?.items ?? []}
        onClose={() => setMenu(null)}
      />

      <Modal
        open={renameTarget !== null}
        title={t('conversations.renameConversation')}
        onClose={() => setRenameTarget(null)}
        footer={
          <>
            <Button onClick={() => setRenameTarget(null)} disabled={renaming}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              loading={renaming}
              disabled={!renameValue.trim()}
              onClick={() => void commitRename()}
            >
              {t('common.rename')}
            </Button>
          </>
        }
      >
        <TextField
          value={renameValue}
          placeholder={t('conversations.renameConversation')}
          ariaLabel={t('conversations.renameConversation')}
          onChange={setRenameValue}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.keyCode === 229) return
            if (event.key === 'Enter') void commitRename()
          }}
        />
      </Modal>
    </>
  )
}

export default ConversationsSidebar
