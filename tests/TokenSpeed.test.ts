/** Verifies stream decode-duration tracking and tokens-per-second calculation helpers. */

import { describe, expect, it } from 'vitest'
import {
  calculateTokensPerSecond,
  estimateOutputTokens,
  finalizeStreamGenerationDuration,
  formatTokensPerSecond,
  MIN_CLIENT_GENERATION_DURATION_MS,
  recordStreamTokenTiming,
} from '@renderer/utils/tokenSpeed'

describe('stream token timing', () => {
  it('returns undefined when fewer than two chunks were received', () => {
    const single = recordStreamTokenTiming(undefined, 1_000)
    expect(finalizeStreamGenerationDuration(undefined)).toBeUndefined()
    expect(finalizeStreamGenerationDuration(single)).toBeUndefined()
  })

  it('ignores sub-threshold spans from buffered multi-line chunks', () => {
    let timing = recordStreamTokenTiming(undefined, 500)
    timing = recordStreamTokenTiming(timing, 500 + MIN_CLIENT_GENERATION_DURATION_MS - 1)
    expect(finalizeStreamGenerationDuration(timing)).toBeUndefined()
  })

  it('returns rounded integer milliseconds from first token to last token', () => {
    let timing = recordStreamTokenTiming(undefined, 100.2)
    timing = recordStreamTokenTiming(timing, 600.4)
    timing = recordStreamTokenTiming(timing, 1_600.9)
    expect(finalizeStreamGenerationDuration(timing)).toBe(1_501)
  })
})

describe('calculateTokensPerSecond', () => {
  it('prefers provider-reported evalDurationMs and excludes TTFT', () => {
    const result = calculateTokensPerSecond({
      status: 'complete',
      content: 'Hello',
      durationMs: 5_000,
      generationDurationMs: 2_000,
      usage: { promptTokens: 10, completionTokens: 200, totalTokens: 210, evalDurationMs: 1_000 },
    })

    expect(result).toEqual({ tokensPerSecond: 200, estimated: false, excludesTtft: true })
  })

  it('uses (tokens - 1) / generationDuration for streamed replies when evalDurationMs is absent', () => {
    const result = calculateTokensPerSecond({
      status: 'complete',
      content: 'Hello world',
      durationMs: 4_000,
      generationDurationMs: 2_000,
      usage: { promptTokens: 20, completionTokens: 101, totalTokens: 121 },
    })

    expect(result).toEqual({ tokensPerSecond: 50, estimated: false, excludesTtft: true })
  })

  it('falls back to end-to-end durationMs for single-token or legacy messages', () => {
    const singleToken = calculateTokensPerSecond({
      status: 'complete',
      content: '4',
      durationMs: 500,
      generationDurationMs: 50,
      usage: { promptTokens: 5, completionTokens: 1, totalTokens: 6 },
    })
    expect(singleToken).toEqual({ tokensPerSecond: 2, estimated: false, excludesTtft: false })

    const legacy = calculateTokensPerSecond({
      status: 'complete',
      content: 'Legacy answer',
      durationMs: 4_000,
      usage: { promptTokens: 10, completionTokens: 120, totalTokens: 130 },
    })
    expect(legacy).toEqual({ tokensPerSecond: 30, estimated: false, excludesTtft: false })
  })

  it('estimates output tokens from reasoning and content when provider usage is missing', () => {
    const message = {
      status: 'stopped' as const,
      reasoning: 'step one two three four',
      content: 'partial answer text here',
      durationMs: 3_000,
      generationDurationMs: 1_000,
    }
    const estimatedTokens = estimateOutputTokens(message)
    const result = calculateTokensPerSecond(message)

    expect(estimatedTokens).toBeGreaterThan(1)
    expect(result).toEqual({
      tokensPerSecond: estimatedTokens - 1,
      estimated: true,
      excludesTtft: true,
    })
  })

  it('ignores embedded data-URL images when estimating output tokens', () => {
    const result = calculateTokensPerSecond({
      status: 'complete',
      content: `![Generated image](data:image/png;base64,${'A'.repeat(2_000)})`,
      durationMs: 2_000,
    })

    expect(result).toBeNull()
  })

  it('returns null for streaming messages without decode timing, errors, or near-zero rates', () => {
    expect(
      calculateTokensPerSecond({
        status: 'streaming',
        content: 'partial',
        usage: { promptTokens: 5, completionTokens: 10, totalTokens: 15 },
      }),
    ).toBeNull()

    expect(
      calculateTokensPerSecond({
        status: 'error',
        content: 'failed',
        durationMs: 1_000,
        usage: { promptTokens: 5, completionTokens: 10, totalTokens: 15 },
      }),
    ).toBeNull()

    expect(
      calculateTokensPerSecond({
        status: 'complete',
        content: '4',
        durationMs: 100_000,
        usage: { promptTokens: 5, completionTokens: 1, totalTokens: 6 },
      }),
    ).toBeNull()
  })
})

describe('formatTokensPerSecond', () => {
  it('formats speeds to one decimal place', () => {
    expect(formatTokensPerSecond(42.36)).toBe('42.4')
    expect(formatTokensPerSecond(120)).toBe('120.0')
  })
})
