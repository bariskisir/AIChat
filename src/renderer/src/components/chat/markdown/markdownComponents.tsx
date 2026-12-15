import { useMemo, useRef } from 'react'
import type { Components } from 'react-markdown'
import type { ChatMessage } from '@shared/index'
import { Tooltip } from '@renderer/ui/Feedback'
import {
  citationHostname,
  findCitationInChildren,
  type CitationTagData,
} from '@renderer/utils/citations'
import styles from '../MessageBubble.module.css'
import CodeBlock from './CodeBlock'
import ImageViewer from './ImageViewer'
import MarkdownSvg from './MarkdownSvg'
import MarkdownTable from './MarkdownTable'
import ShadowDomStyle from './ShadowDomStyle'

const MarkdownLink: NonNullable<Components['a']> = ({ href, children }) => (
  <button
    type="button"
    className={styles.link}
    onClick={() => href && void window.app.openExternal(href)}
  >
    {children}
  </button>
)

const CitationTooltipCard = ({ citation }: { citation: CitationTagData }): React.JSX.Element => (
  <div className={styles.citationTooltipCard}>
    <div className={styles.citationTooltipTitle}>
      {citation.title || citationHostname(citation.url)}
    </div>
    {citation.content && <div className={styles.citationTooltipContent}>{citation.content}</div>}
    <div className={styles.citationTooltipHost}>{citationHostname(citation.url)}</div>
  </div>
)

const CitationSup: NonNullable<Components['a']> = ({ href, children }) => {
  const citationData = findCitationInChildren(children)
  if (citationData) {
    let parsed: CitationTagData
    try {
      parsed = JSON.parse(citationData)
    } catch {
      return <MarkdownLink href={href}>{children}</MarkdownLink>
    }
    return (
      <Tooltip placement="top" title={<CitationTooltipCard citation={parsed} />}>
        <sup className={styles.citationSup}>
          <button
            type="button"
            className={styles.citationSupButton}
            onClick={() => parsed.url && void window.app.openExternal(parsed.url)}
          >
            {parsed.id}
          </button>
        </sup>
      </Tooltip>
    )
  }
  return <MarkdownLink href={href}>{children}</MarkdownLink>
}

const createTableComponent =
  (getMessageContent: () => string): NonNullable<Components['table']> =>
  (props) => (
    <MarkdownTable
      onCopy={async () => {
        const position = props.node?.position
        if (!position?.start?.line || !position.end?.line) return ''
        return getMessageContent()
          .split('\n')
          .slice(position.start.line - 1, position.end.line)
          .join('\n')
          .trim()
      }}
    >
      {props.children}
    </MarkdownTable>
  )

const STATIC_COMPONENTS: Partial<Components> = {
  a: CitationSup,
  code: CodeBlock,
  img: ({ node: _node, style: _style, ...rest }) => <ImageViewer {...rest} />,
  svg: MarkdownSvg,
  pre: ({ node: _node, className, ...rest }) => (
    <pre className={`${styles.markdownPre} ${className ?? ''}`} {...rest} />
  ),
  p: ({ node: _node, ...rest }) => {
    const hasImage = _node?.children.some(
      (child) => child.type === 'element' && child.tagName === 'img',
    )
    if (hasImage) return <div {...rest} />
    return <p {...rest} />
  },
  style: (props) => <ShadowDomStyle>{props.children}</ShadowDomStyle>,
}

export const createMarkdownComponents = (getMessageContent: () => string): Partial<Components> => ({
  ...STATIC_COMPONENTS,
  table: createTableComponent(getMessageContent),
})

export const useStableMarkdownComponents = (message: ChatMessage): Partial<Components> => {
  const contentRef = useRef(message.content)
  contentRef.current = message.content
  return useMemo(() => createMarkdownComponents(() => contentRef.current), [])
}
