import { ArrowDown, ArrowUp, Clock, Zap } from 'lucide-react'
import type { ChatMessage, TokenUsage } from '@shared/index'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { calculateTokensPerSecond, formatTokensPerSecond } from '@renderer/utils/tokenSpeed'
import styles from './MessageBubble.module.css'

interface TokenUsageCardProps {
  usage?: TokenUsage | undefined
  message: ChatMessage
}

const formatDuration = (milliseconds: number): string => {
  const seconds = Math.max(0, milliseconds) / 1_000
  if (seconds < 60) return `${seconds.toFixed(1)}s`
  const minutes = Math.floor(seconds / 60)
  const rest = Math.floor(seconds % 60)
  return `${minutes}m ${rest}s`
}

const TokenUsageCard = ({ usage, message }: TokenUsageCardProps): React.JSX.Element | null => {
  const { t } = useTranslation()

  const speed = calculateTokensPerSecond(message, usage)
  if (!usage && !speed) return null

  const elapsed =
    message.durationMs !== undefined
      ? message.durationMs
      : message.status === 'streaming' && message.reasoningStartedAt
        ? Date.now() - message.reasoningStartedAt
        : null

  return (
    <div className={styles.usage}>
      {usage && (
        <>
          <span>
            <ArrowUp size={11} />
            {t('chat.inputTokens', { count: usage.promptTokens })}
          </span>
          <span>
            <ArrowDown size={11} />
            {t('chat.outputTokens', { count: usage.completionTokens })}
          </span>
        </>
      )}
      <span>
        <Clock size={11} />
        {elapsed !== null
          ? formatDuration(elapsed)
          : new Date(message.createdAt).toLocaleTimeString()}
      </span>
      {speed && (
        <span>
          <Zap size={11} />
          {t(speed.estimated ? 'chat.estimatedTokensPerSecond' : 'chat.tokensPerSecond', {
            rate: formatTokensPerSecond(speed.tokensPerSecond),
          })}
        </span>
      )}
    </div>
  )
}

export default TokenUsageCard
