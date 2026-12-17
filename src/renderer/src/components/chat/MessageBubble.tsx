import { memo, useMemo, useRef, useState } from 'react'
import { Bot, Copy, GitBranch, Pencil, RefreshCw, Trash2, User, Users } from 'lucide-react'
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown'
import type { PluggableList } from 'unified'
import rehypeKatex from 'rehype-katex'
import rehypeRaw from 'rehype-raw'
import remarkCjkFriendly from 'remark-cjk-friendly'
import remarkGfm from 'remark-gfm'
import remarkAlert from 'remark-github-blockquote-alert'
import remarkMath from 'remark-math'
import { estimateTextTokens, type ChatMessage } from '@shared/index'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { Button } from '@renderer/ui/Button'
import { Tooltip } from '@renderer/ui/Feedback'
import { withCitationTags } from '@renderer/utils/citations'
import {
  clampText,
  COLLAPSED_PREVIEW_CHARACTERS,
  formatCharacterCount,
  isOverlongMessage,
} from '@renderer/utils/largeText'
import { convertLatexDelimiters, stripBlankLinesInSvg } from '@renderer/utils/markdown'
import { getModelLogo } from '@renderer/utils/modelLogos'
import { createStreamingTextProjection } from '@renderer/utils/streamingProjection'
import 'katex/dist/katex.min.css'
import 'remark-github-blockquote-alert/alert.css'
import ThinkingBlock from './ThinkingBlock'
import SearchBlock from './SearchBlock'
import TokenUsageCard from './TokenUsageCard'
import { ImageLightboxProvider } from './markdown/ImageLightbox'
import { useStableMarkdownComponents } from './markdown/markdownComponents'
import remarkDisableConstructs from './markdown/remarkDisableConstructs'
import rehypeHeadingIds from './markdown/rehypeHeadingIds'
import rehypeScalableSvg from './markdown/rehypeScalableSvg'
import styles from './MessageBubble.module.css'

const ALLOWED_ELEMENTS =
  /<(style|p|div|span|b|i|strong|em|ul|ol|li|table|tr|td|th|thead|tbody|h[1-6]|blockquote|pre|code|br|hr|svg|path|circle|rect|line|polyline|polygon|text|g|defs|title|desc|tspan|sub|sup|details|summary)/i
const DISALLOWED_ELEMENTS = ['iframe', 'script']

export interface MessageBubbleProps {
  message: ChatMessage
  modelLabel: string
  expanded?: boolean
  onEdit: () => void
  onRegenerate: () => void
  onAnotherModel: () => void
  onDelete: () => void
  onBranch: () => void
}

const transformUrl = (url: string): string => {
  if (url.startsWith('data:image/png') || url.startsWith('data:image/jpeg')) return url
  const transformed = defaultUrlTransform(url)
  if (!transformed && /^https?:\/\//i.test(url)) return url
  return transformed
}

const MessageBubble = ({
  message,
  modelLabel,
  expanded,
  onEdit,
  onRegenerate,
  onAnotherModel,
  onDelete,
  onBranch,
}: MessageBubbleProps): React.JSX.Element => {
  const { t } = useTranslation()
  const assistant = message.role === 'assistant'
  const userTokenCount = message.tokenCount ?? estimateTextTokens(message.content)

  const searchQueries = message.searchQueries ?? []
  const searchRunning = searchQueries.some((sq) => sq.done !== true)
  const searchFailed = searchQueries.every((sq) => sq.done === true && sq.count < 0)
  const searchCount = searchQueries.reduce(
    (sum, sq) => (sq.done === true && sq.count >= 0 ? sum + sq.count : sum),
    0,
  )
  const modelLogo = assistant
    ? getModelLogo(message.model ? { modelId: message.model.modelId } : undefined)
    : undefined

  const streamedHereRef = useRef(false)
  if (message.status === 'streaming') streamedHereRef.current = true
  const [showFullContent, setShowFullContent] = useState(false)
  const collapsed =
    !showFullContent && !streamedHereRef.current && isOverlongMessage(message.content)

  const collapsedPreview = useMemo(
    () => (collapsed ? clampText(message.content, COLLAPSED_PREVIEW_CHARACTERS) : ''),
    [collapsed, message.content],
  )

  const markdownContent = useMemo(() => {
    if (collapsed) return ''
    const padded = withCitationTags(message.content, message.citations ?? [])
    const viewContent =
      message.status === 'streaming'
        ? createStreamingTextProjection(padded, ({ language, lineCount, charCount }) =>
            t('chat.codeBlockProgress', {
              language,
              lines: lineCount.toLocaleString(),
              characters: charCount.toLocaleString(),
            }),
          )
        : padded
    return stripBlankLinesInSvg(convertLatexDelimiters(viewContent))
  }, [collapsed, message.content, message.citations, message.status, t])

  const remarkPlugins = useMemo<PluggableList>(
    () => [
      [remarkGfm, { singleTilde: false }],
      remarkAlert,
      remarkCjkFriendly,
      remarkDisableConstructs(['codeIndented']),
      remarkMath,
    ],
    [],
  )

  const rehypePlugins = useMemo<PluggableList>(() => {
    const plugins: PluggableList = []
    if (ALLOWED_ELEMENTS.test(markdownContent)) {
      plugins.push(rehypeRaw, rehypeScalableSvg)
    }
    plugins.push(rehypeHeadingIds, rehypeKatex)
    return plugins
  }, [markdownContent])

  const components = useStableMarkdownComponents(message)

  const copyMessage = async (): Promise<void> => {
    await navigator.clipboard.writeText(message.content)
  }

  return (
    <article
      className={`${styles.message} ${assistant ? styles.assistant : ''} ${expanded ? styles.messageExpanded : ''}`}
    >
      {modelLogo ? (
        <div className={styles.avatarPlain}>
          <img src={modelLogo} alt="" />
        </div>
      ) : (
        <div className={styles.avatar}>{assistant ? <Bot size={17} /> : <User size={17} />}</div>
      )}
      <div className={styles.body}>
        <header className={styles.header}>
          <strong>{assistant ? modelLabel || t('chat.assistant') : t('chat.you')}</strong>
          {message.status === 'streaming' && (
            <span className={styles.generating}>{t('chat.generating')}</span>
          )}
          {message.status === 'stopped' && <span>{t('chat.stopped')}</span>}
          {message.status === 'error' && (
            <span className={styles.error}>{t('chat.requestFailed')}</span>
          )}
        </header>
        {message.status === 'error' &&
          message.error &&
          message.error !== t('chat.requestFailed') && (
            <div className={styles.errorDetails}>{message.error}</div>
          )}
        {message.attachments && message.attachments.length > 0 && (
          <div className={styles.attachments}>
            {message.attachments.map((attachment) => (
              <span key={attachment.id}>
                {attachment.name}
                {attachment.kind === 'text' && attachment.extractedText
                  ? ` · ${t('chat.attachmentCharacters', {
                      characters: formatCharacterCount(attachment.extractedText.length),
                    })}`
                  : ''}
              </span>
            ))}
          </div>
        )}
        {message.reasoning && (
          <ThinkingBlock
            content={message.reasoning}
            streaming={message.status === 'streaming'}
            startedAt={message.reasoningStartedAt}
          />
        )}
        {searchQueries.length > 0 && (
          <SearchBlock
            running={searchRunning}
            failed={searchFailed}
            count={searchCount}
            engine={searchQueries[0]?.engine ?? ''}
            citations={message.citations ?? []}
          />
        )}
        <div className={styles.markdown}>
          {collapsed ? (
            <div className={styles.longText}>
              <pre className={styles.longTextPreview}>{collapsedPreview}</pre>
              <div className={styles.longTextBar}>
                <span>
                  {t('chat.longTextCollapsed', {
                    characters: formatCharacterCount(message.content.length),
                  })}
                </span>
                <Button variant="ghost" size="sm" onClick={() => setShowFullContent(true)}>
                  {t('chat.showFullText')}
                </Button>
              </div>
            </div>
          ) : message.content ? (
            <>
              <ImageLightboxProvider>
                <ReactMarkdown
                  remarkPlugins={remarkPlugins}
                  rehypePlugins={rehypePlugins}
                  components={components}
                  disallowedElements={DISALLOWED_ELEMENTS}
                  urlTransform={transformUrl}
                >
                  {markdownContent}
                </ReactMarkdown>
              </ImageLightboxProvider>
              {showFullContent && (
                <div className={styles.longTextBar}>
                  <Button variant="ghost" size="sm" onClick={() => setShowFullContent(false)}>
                    {t('chat.hideFullText')}
                  </Button>
                </div>
              )}
            </>
          ) : message.status === 'streaming' ? (
            <span className={styles.cursor}>●</span>
          ) : null}
        </div>
        {assistant &&
        (message.usage ||
          ((message.status === 'complete' || message.status === 'stopped') &&
            (message.content || message.reasoning))) ? (
          <TokenUsageCard usage={message.usage} message={message} />
        ) : !assistant && userTokenCount > 0 ? (
          <div className={styles.usage}>
            <span>{t('chat.estimatedTokens', { count: userTokenCount })}</span>
          </div>
        ) : null}
        <div className={styles.actions}>
          <Tooltip title={t('chat.copy')}>
            <Button
              variant="ghost"
              size="sm"
              aria-label={t('chat.copy')}
              icon={<Copy size={14} />}
              onClick={() => void copyMessage()}
            />
          </Tooltip>
          {assistant ? (
            <>
              <Tooltip title={t('chat.regenerate')}>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={t('chat.regenerate')}
                  icon={<RefreshCw size={14} />}
                  onClick={onRegenerate}
                />
              </Tooltip>
              <Tooltip title={t('chat.anotherModel')}>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={t('chat.anotherModel')}
                  icon={<Users size={14} />}
                  onClick={onAnotherModel}
                />
              </Tooltip>
            </>
          ) : (
            <Tooltip title={t('common.edit')}>
              <Button
                variant="ghost"
                size="sm"
                aria-label={t('common.edit')}
                icon={<Pencil size={14} />}
                onClick={onEdit}
              />
            </Tooltip>
          )}
          <Tooltip title={t('chat.newBranch')}>
            <Button
              variant="ghost"
              size="sm"
              aria-label={t('chat.newBranch')}
              icon={<GitBranch size={14} />}
              onClick={onBranch}
            />
          </Tooltip>
          <Tooltip title={t('common.delete')}>
            <Button
              variant="ghost"
              size="sm"
              aria-label={t('common.delete')}
              className={styles.deleteAction}
              icon={<Trash2 size={14} />}
              onClick={onDelete}
            />
          </Tooltip>
        </div>
      </div>
    </article>
  )
}

export default memo(MessageBubble, (prev, next) => {
  return (
    prev.message === next.message &&
    prev.modelLabel === next.modelLabel &&
    prev.expanded === next.expanded
  )
})
