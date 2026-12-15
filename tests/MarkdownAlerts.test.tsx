import { renderToStaticMarkup } from 'react-dom/server'
import ReactMarkdown from 'react-markdown'
import remarkAlert from 'remark-github-blockquote-alert'
import remarkGfm from 'remark-gfm'
import { describe, expect, it } from 'vitest'

describe('GitHub blockquote alerts', () => {
  it('renders a NOTE alert with the expected marker classes', () => {
    const html = renderToStaticMarkup(
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkAlert]}>
        {'> [!NOTE]\n> Alert body'}
      </ReactMarkdown>,
    )

    expect(html).toContain('markdown-alert')
    expect(html).toContain('markdown-alert-note')
    expect(html).toContain('Alert body')
  })

  it('renders a WARNING alert as a warning marker', () => {
    const html = renderToStaticMarkup(
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkAlert]}>
        {'> [!WARNING]\n> Careful here'}
      </ReactMarkdown>,
    )

    expect(html).toContain('markdown-alert-warning')
  })

  it('keeps plain blockquotes unchanged', () => {
    const html = renderToStaticMarkup(
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkAlert]}>{'> Just a quote'}</ReactMarkdown>,
    )

    expect(html).not.toContain('markdown-alert')
    expect(html).toContain('<blockquote>')
  })
})
