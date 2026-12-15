import { Check } from 'lucide-react'
import { useRef, useState } from 'react'
import { REASONING_EFFORTS, type ReasoningEffort } from '@shared/index'
import {
  MdiLightbulbAutoOutline,
  MdiLightbulbOffOutline,
  MdiLightbulbOn,
  MdiLightbulbOn30,
  MdiLightbulbOn50,
  MdiLightbulbOn80,
  MdiLightbulbOn90,
  MdiLightbulbQuestion,
} from '@renderer/components/app/icons'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { Button } from '@renderer/ui/Button'
import { Tooltip } from '@renderer/ui/Feedback'
import { Popover } from '@renderer/ui/Popover'
import styles from './ChatToolControl.module.css'

export interface ReasoningControlProps {
  options: ReasoningEffort[]
  value: ReasoningEffort
  onChange: (value: ReasoningEffort) => void
}

const reasoningIcon = (effort: ReasoningEffort, size = 18): React.JSX.Element => {
  const props = { width: size, height: size }
  switch (effort) {
    case 'default':
      return <MdiLightbulbQuestion {...props} />
    case 'off':
      return <MdiLightbulbOffOutline {...props} />
    case 'minimal':
      return <MdiLightbulbOn30 {...props} />
    case 'low':
      return <MdiLightbulbOn50 {...props} />
    case 'medium':
      return <MdiLightbulbOn80 {...props} />
    case 'high':
      return <MdiLightbulbOn90 {...props} />
    case 'xhigh':
      return <MdiLightbulbOn {...props} />
    case 'auto':
      return <MdiLightbulbAutoOutline {...props} />
    default:
      return <MdiLightbulbOn {...props} />
  }
}

const isKnownEffort = (effort: ReasoningEffort): effort is (typeof REASONING_EFFORTS)[number] =>
  (REASONING_EFFORTS as readonly string[]).includes(effort)

const formatExtraEffort = (effort: ReasoningEffort): string =>
  effort.length > 0 ? `${effort.charAt(0).toUpperCase()}${effort.slice(1)}` : effort

const ReasoningControl = ({
  options,
  value,
  onChange,
}: ReasoningControlProps): React.JSX.Element => {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const anchorRef = useRef<HTMLSpanElement>(null)
  const uniqueOptions = [...new Set(options)]
  const orderedOptions = uniqueOptions.includes('off')
    ? (['off', ...uniqueOptions.filter((option) => option !== 'off')] as ReasoningEffort[])
    : uniqueOptions
  const active = value !== 'off' && value !== 'default'

  const selectEffort = (option: ReasoningEffort): void => {
    onChange(option)
    setOpen(false)
  }

  return (
    <span ref={anchorRef} className={styles.anchor}>
      <Tooltip title={t('chat.reasoning')}>
        <Button
          variant="ghost"
          className={`${styles.toolButton} ${active ? styles.active : ''}`}
          aria-label={t('chat.reasoning')}
          aria-pressed={active}
          icon={reasoningIcon(value)}
          onClick={() => setOpen((current) => !current)}
        />
      </Tooltip>
      <Popover open={open} anchorRef={anchorRef} onClose={() => setOpen(false)}>
        <div className={styles.panel}>
          <div className={styles.panelTitle}>{t('chat.reasoning')}</div>
          {orderedOptions.map((option) => (
            <button
              type="button"
              className={`${styles.choice} ${value === option ? styles.selected : ''}`}
              key={option}
              onClick={() => selectEffort(option)}
            >
              <span className={styles.choiceIcon}>{reasoningIcon(option, 16)}</span>
              <span className={styles.choiceText}>
                <strong>
                  {isKnownEffort(option)
                    ? t(`chat.reasoningLevels.${option}`)
                    : formatExtraEffort(option)}
                </strong>
                {isKnownEffort(option) ? (
                  <small>{t(`chat.reasoningDescriptions.${option}`)}</small>
                ) : null}
              </span>
              {value === option && <Check size={15} />}
            </button>
          ))}
        </div>
      </Popover>
    </span>
  )
}

export default ReasoningControl
