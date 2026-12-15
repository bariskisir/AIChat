import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { ConversationSummary } from '@shared/index'
import { useConversationTabs } from '@renderer/hooks/useConversationTabs'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { useAppSelector } from '@renderer/state/useAppStore'
import { Button } from '@renderer/ui/Button'
import { FloatingMenu, type MenuItem } from '@renderer/ui/DropdownMenu'
import { Tooltip } from '@renderer/ui/Feedback'
import { TextField } from '@renderer/ui/Fields'
import { Modal } from '@renderer/ui/Modal'
import styles from './ConversationTabs.module.css'

interface ConversationTabsProps {
  expanded: boolean
}

const ConversationTabs = ({ expanded }: ConversationTabsProps): React.JSX.Element | null => {
  const { t } = useTranslation()
  const tabs = useConversationTabs()
  const sidebarOpen = useAppSelector((state) => state.conversationsSidebarOpen)
  const conversations = useAppSelector((state) => state.conversations)
  const currentConversation = useAppSelector((state) => state.currentConversation)
  const generatingConversationIds = useAppSelector((state) => state.generatingConversationIds)
  const titleGeneratingConversationId = useAppSelector(
    (state) => state.titleGeneratingConversationId,
  )
  const [renameTarget, setRenameTarget] = useState<ConversationSummary | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [menu, setMenu] = useState<{
    anchor: { x: number; y: number }
    items: MenuItem[]
  } | null>(null)

  if (sidebarOpen) return null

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
    const renamed = await tabs.renameTab(renameTarget.id, renameValue.trim())
    setRenaming(false)
    if (renamed) setRenameTarget(null)
  }

  const openTabMenu = (event: React.MouseEvent, item: ConversationSummary): void => {
    event.preventDefault()
    event.stopPropagation()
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
          onSelect: () => tabs.deleteTab(item.id),
        },
      ],
    })
  }

  return (
    <nav
      className={`${styles.tabBar} ${expanded ? '' : styles.compact}`}
      aria-label={t('nav.conversations')}
    >
      <span className={styles.label}>{t('nav.conversations')}</span>
      <div className={styles.strip}>
        {conversations.map((item) => {
          const active = item.id === currentConversation?.id
          const generating =
            titleGeneratingConversationId === item.id || generatingConversationIds.includes(item.id)
          return (
            <div
              key={item.id}
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              className={`${styles.item} ${active ? styles.active : ''}`}
              onContextMenu={(event) => openTabMenu(event, item)}
            >
              <button
                type="button"
                className={styles.openButton}
                onClick={() => tabs.openTab(item.id)}
              >
                <span className={`${styles.itemTitle} ${generating ? styles.generatingTitle : ''}`}>
                  {displayTitle(item)}
                </span>
              </button>
              <Tooltip title={t('common.delete')}>
                <Button
                  variant="ghost"
                  size="sm"
                  className={styles.deleteButton}
                  aria-label={t('common.delete')}
                  icon={<Trash2 size={13} />}
                  disabled={onlyEmptyConversation}
                  onClick={(event) => {
                    event.stopPropagation()
                    tabs.deleteTab(item.id)
                  }}
                />
              </Tooltip>
            </div>
          )
        })}
      </div>
      <div className={styles.actions}>
        <Tooltip title={t('conversations.deleteAll')}>
          <Button
            variant="ghost"
            size="sm"
            className={styles.actionDanger}
            aria-label={t('conversations.deleteAll')}
            icon={<Trash2 size={15} />}
            disabled={conversations.length === 0 || onlyEmptyConversation}
            onClick={tabs.deleteAllTabs}
          />
        </Tooltip>
        <Tooltip title={t('conversations.newConversation')}>
          <Button
            variant="ghost"
            size="sm"
            className={styles.actionButton}
            aria-label={t('conversations.newConversation')}
            icon={<Plus size={15} />}
            onClick={tabs.createNewTab}
          />
        </Tooltip>
      </div>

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
          maxLength={200}
          placeholder={t('conversations.renameConversation')}
          ariaLabel={t('conversations.renameConversation')}
          onChange={setRenameValue}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.keyCode === 229) return
            if (event.key === 'Enter') void commitRename()
          }}
        />
      </Modal>
    </nav>
  )
}

export default ConversationTabs
