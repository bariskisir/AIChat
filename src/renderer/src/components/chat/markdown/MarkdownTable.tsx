import { useLayoutEffect, useState } from 'react'
import { Tooltip } from '@renderer/ui/Feedback'
import { Check, Copy } from 'lucide-react'
import { useTranslation } from '@renderer/hooks/useTranslation'
import styles from '../MessageBubble.module.css'

interface MarkdownTableProps {
  children: React.ReactNode
  onCopy: () => Promise<string>
}

const MarkdownTable = ({ children, onCopy }: MarkdownTableProps): React.JSX.Element => {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)

  useLayoutEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])

  const copyTable = async (): Promise<void> => {
    const tableMarkdown = await onCopy()
    if (!tableMarkdown) return
    await navigator.clipboard.writeText(tableMarkdown)
    setCopied(true)
  }

  return (
    <div className={styles.tableWrapper}>
      <div className={styles.tableScroll}>
        <table>{children}</table>
      </div>
      <div className={styles.tableToolbar}>
        <Tooltip title={copied ? t('common.copied') : t('common.copy')}>
          <button
            type="button"
            className={styles.tableCopy}
            aria-label={copied ? t('common.copied') : t('common.copy')}
            onClick={() => void copyTable()}
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
          </button>
        </Tooltip>
      </div>
    </div>
  )
}

export default MarkdownTable
