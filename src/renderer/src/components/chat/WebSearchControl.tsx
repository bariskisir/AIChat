import { Check, Globe, Power } from 'lucide-react'
import { useRef, useState } from 'react'
import type { WebSearchMode } from '@shared/index'
import { BingLogo, DuckDuckGoLogo, GoogleLogo } from '@renderer/components/app/icons'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { Button } from '@renderer/ui/Button'
import { Tooltip } from '@renderer/ui/Feedback'
import { Popover } from '@renderer/ui/Popover'
import { Switch } from '@renderer/ui/Switch'
import styles from './ChatToolControl.module.css'

export interface WebSearchControlProps {
  value: WebSearchMode
  onChange: (value: WebSearchMode) => void
  useWebSearchFallback: boolean
  onWebSearchFallbackChange: (value: boolean) => void
}

const WEB_SEARCH_LABELS: Record<Exclude<WebSearchMode, 'off'>, string> = {
  google: 'Google',
  bing: 'Bing',
  duckduckgo: 'DuckDuckGo',
}

const webSearchIcon = (mode: WebSearchMode, size = 18): React.JSX.Element => {
  if (mode === 'off') return <Globe size={size} />
  if (mode === 'google') return <GoogleLogo width={size} height={size} />
  if (mode === 'bing') return <BingLogo width={size} height={size} />
  return <DuckDuckGoLogo width={size} height={size} />
}

const WebSearchControl = ({
  value,
  onChange,
  useWebSearchFallback,
  onWebSearchFallbackChange,
}: WebSearchControlProps): React.JSX.Element => {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const anchorRef = useRef<HTMLSpanElement>(null)
  const modes: WebSearchMode[] = ['off', 'google', 'bing', 'duckduckgo']

  const selectMode = (mode: WebSearchMode): void => {
    onChange(mode)
    setOpen(false)
  }

  return (
    <span ref={anchorRef} className={styles.anchor}>
      <Tooltip title={t('chat.webSearch')}>
        <Button
          variant="ghost"
          className={`${styles.toolButton} ${value !== 'off' ? styles.active : ''}`}
          aria-label={t('chat.webSearch')}
          aria-pressed={value !== 'off'}
          icon={webSearchIcon(value)}
          onClick={() => setOpen((current) => !current)}
        />
      </Tooltip>
      <Popover open={open} anchorRef={anchorRef} onClose={() => setOpen(false)}>
        <div className={styles.panel}>
          <div className={styles.panelTitle}>{t('chat.webSearch')}</div>
          {modes.map((mode) => (
            <button
              type="button"
              className={`${styles.choice} ${value === mode ? styles.selected : ''}`}
              key={mode}
              onClick={() => selectMode(mode)}
            >
              <span className={styles.choiceIcon}>
                {mode === 'off' ? <Power size={16} /> : webSearchIcon(mode, 16)}
              </span>
              <span className={styles.choiceText}>
                <strong>
                  {mode === 'off'
                    ? t('chat.off')
                    : WEB_SEARCH_LABELS[mode as Exclude<WebSearchMode, 'off'>]}
                </strong>
                <small>{t(`chat.webSearchDescriptions.${mode}`)}</small>
              </span>
              {value === mode && <Check size={15} />}
            </button>
          ))}
          <div className={styles.panelDivider} />
          <div className={styles.searchFallbackRow}>
            <span className={styles.choiceText}>
              <strong>{t('chat.useWebSearchFallback')}</strong>
            </span>
            <Switch
              size="sm"
              checked={useWebSearchFallback}
              ariaLabel={t('chat.useWebSearchFallback')}
              onChange={onWebSearchFallbackChange}
            />
          </div>
        </div>
      </Popover>
    </span>
  )
}

export default WebSearchControl
