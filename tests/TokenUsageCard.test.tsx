/** Verifies TokenUsageCard renders exact and estimated tokens-per-second alongside duration. */

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { ChatMessage } from '@shared/index'
import TokenUsageCard from '@renderer/components/chat/TokenUsageCard'

const baseMessage: ChatMessage = {
  id: '00000000-0000-4000-8000-000000000010',
  role: 'assistant',
  content: 'Hello world from AI Chat.',
  createdAt: '2026-01-01T00:00:00.000Z',
  status: 'complete',
}

describe('TokenUsageCard', () => {
  it('renders tokens per second next to duration when usage is present', () => {
    const usage = { promptTokens: 25, completionTokens: 101, totalTokens: 126 }
    const html = renderToStaticMarkup(
      <TokenUsageCard
        usage={usage}
        message={{ ...baseMessage, usage, durationMs: 3_500, generationDurationMs: 2_000 }}
      />,
    )

    expect(html).toContain('25 input')
    expect(html).toContain('101 output')
    expect(html).toContain('3.5s')
    expect(html).toContain('50.0 tok/s')
  })

  it('renders estimated tokens per second and duration when provider usage is missing', () => {
    const html = renderToStaticMarkup(
      <TokenUsageCard
        message={{
          ...baseMessage,
          content: 'This response has enough text for a local token estimate.',
          durationMs: 2_000,
          generationDurationMs: 1_000,
        }}
      />,
    )

    expect(html).toContain('2.0s')
    expect(html).toMatch(/≈ \d+\.\d tok\/s/)
    expect(html).not.toContain('input')
    expect(html).not.toContain('output')
  })

  it('renders nothing when usage is missing and no speed can be computed', () => {
    expect(renderToStaticMarkup(<TokenUsageCard message={{ ...baseMessage }} />)).toBe('')
    expect(
      renderToStaticMarkup(
        <TokenUsageCard
          message={{
            ...baseMessage,
            content: '![Generated image](data:image/png;base64,AAAA)',
            durationMs: 1_000,
          }}
        />,
      ),
    ).toBe('')
  })
})
