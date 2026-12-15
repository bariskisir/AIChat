import type { ReactElement } from 'react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@renderer/components/chat/markdown/CodeBlock', () => ({ default: () => null }))
vi.mock('@renderer/components/chat/markdown/ImageViewer', () => ({ default: () => null }))
vi.mock('@renderer/components/chat/markdown/MarkdownSvg', () => ({ default: () => null }))
vi.mock('@renderer/components/chat/markdown/MarkdownTable', () => ({ default: () => null }))
vi.mock('@renderer/components/chat/markdown/ShadowDomStyle', () => ({ default: () => null }))

import { createMarkdownComponents } from '@renderer/components/chat/markdown/markdownComponents'

const invoke = (renderer: unknown, props: unknown): ReactElement =>
  (renderer as unknown as (p: unknown) => ReactElement)(props)

const tableOnCopy = (map: ReturnType<typeof createMarkdownComponents>): (() => Promise<string>) => {
  const element = invoke(map.table, {
    node: {
      position: { start: { line: 2 }, end: { line: 3 } },
    },
  })
  return (element as ReactElement<{ onCopy: () => Promise<string> }>).props.onCopy
}

describe('createMarkdownComponents', () => {
  it('exposes every renderer the Markdown pipeline requires', () => {
    const map = createMarkdownComponents(() => '')

    expect(map.a).toBeDefined()
    expect(map.code).toBeDefined()
    expect(map.table).toBeDefined()
    expect(map.img).toBeDefined()
    expect(map.svg).toBeDefined()
    expect(map.pre).toBeDefined()
    expect(map.p).toBeDefined()
    expect(map.style).toBeDefined()
  })

  it('slices table source lines from the live message content getter', async () => {
    let content = 'header\nfirst row\nsecond row'
    const map = createMarkdownComponents(() => content)
    const onCopy = tableOnCopy(map)

    expect(await onCopy()).toBe('first row\nsecond row')

    content = 'header\nthird row'
    expect(await onCopy()).toBe('third row')
  })

  it('renders image-only paragraphs as divs and text paragraphs as p', () => {
    const map = createMarkdownComponents(() => '')
    const paragraph = map.p

    const imageElement = invoke(paragraph, {
      node: { children: [{ type: 'element', tagName: 'img' }] },
    })
    expect(imageElement.type).toBe('div')

    const textElement = invoke(paragraph, {
      node: { children: [{ type: 'text', value: 'hello' }] },
    })
    expect(textElement.type).toBe('p')
  })

  it('applies the markdown pre class to fenced code containers', () => {
    const map = createMarkdownComponents(() => '')
    const preElement = invoke(map.pre, {})

    expect(String((preElement as ReactElement<{ className: string }>).props.className)).toContain(
      'markdownPre',
    )
  })
})
