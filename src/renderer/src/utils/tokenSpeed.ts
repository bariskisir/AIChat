/**
 * Computes and formats assistant generation speed (tokens per second), preferring
 * decode-only duration (excluding TTFT) over end-to-end response duration.
 */

import { estimateTextTokens, type ChatMessage, type TokenUsage } from '@shared/index'

/**
 * Ignores sub-10ms client-side spans caused by buffered multi-line SSE chunks
 * arriving in a single network read or event-loop tick.
 */
export const MIN_CLIENT_GENERATION_DURATION_MS = 10

/** Minimum displayable speed before one-decimal rounding would read as 0.0. */
const MIN_DISPLAY_TOKENS_PER_SECOND = 0.05

/** Strips embedded markdown data-URL images so base64 payloads are not counted as text tokens. */
const DATA_URL_IMAGE_PATTERN = /!\[[^\]]*\]\(data:[^)\s]+\)/gu

/** Tracks monotonic arrival timestamps for one in-flight streamed assistant message. */
export interface StreamTiming {
  firstTokenAt: number
  lastTokenAt: number
  chunkCount: number
}

/** Resolved output generation rate along with whether tokens were estimated locally. */
export interface TokenSpeedMetric {
  tokensPerSecond: number
  estimated: boolean
  excludesTtft: boolean
}

/** Records one non-empty streamed reasoning or content chunk using a monotonic timestamp. */
export const recordStreamTokenTiming = (
  current: StreamTiming | undefined,
  nowMs: number,
): StreamTiming => {
  if (!current) return { firstTokenAt: nowMs, lastTokenAt: nowMs, chunkCount: 1 }
  return {
    firstTokenAt: current.firstTokenAt,
    lastTokenAt: Math.max(current.lastTokenAt, nowMs),
    chunkCount: current.chunkCount + 1,
  }
}

/** Returns the decode span in integer milliseconds when at least two streamed chunks arrived. */
export const finalizeStreamGenerationDuration = (
  timing: StreamTiming | undefined,
): number | undefined => {
  if (!timing || timing.chunkCount < 2) return undefined
  const durationMs = Math.round(timing.lastTokenAt - timing.firstTokenAt)
  return durationMs >= MIN_CLIENT_GENERATION_DURATION_MS ? durationMs : undefined
}

/** Estimates assistant output tokens (reasoning plus visible text) excluding inline image data URLs. */
export const estimateOutputTokens = (
  message: Pick<ChatMessage, 'content' | 'reasoning'>,
): number => {
  const reasoning = message.reasoning ? estimateTextTokens(message.reasoning) : 0
  const rawContent = message.content.includes('data:')
    ? message.content.replace(DATA_URL_IMAGE_PATTERN, '')
    : message.content
  const content = estimateTextTokens(rawContent)
  return reasoning + content
}

/**
 * Computes output tokens per second for an assistant message.
 *
 * Uses provider-reported decode time (`evalDurationMs`) when present (`tokens / s`),
 * otherwise client-measured first-to-last token time (`generationDurationMs`) via
 * `(tokens - 1) / s` because the first token completes at TTFT, and finally
 * end-to-end `durationMs` (`tokens / s`) for single-chunk or legacy messages.
 */
export const calculateTokensPerSecond = (
  message: Pick<
    ChatMessage,
    'content' | 'reasoning' | 'usage' | 'durationMs' | 'generationDurationMs' | 'status'
  >,
  usage: TokenUsage | undefined = message.usage,
): TokenSpeedMetric | null => {
  if (message.status === 'error') return null
  if (
    message.status === 'streaming' &&
    !usage?.evalDurationMs &&
    message.generationDurationMs === undefined
  ) {
    return null
  }

  const reportedTokens = usage && usage.completionTokens > 0 ? usage.completionTokens : 0
  const estimated = reportedTokens === 0
  const outputTokens = estimated ? estimateOutputTokens(message) : reportedTokens
  if (outputTokens <= 0) return null

  let tokensPerSecond: number | null = null
  let excludesTtft = false

  if (!estimated && usage?.evalDurationMs !== undefined && usage.evalDurationMs > 0) {
    tokensPerSecond = (outputTokens * 1_000) / usage.evalDurationMs
    excludesTtft = true
  } else if (
    message.generationDurationMs !== undefined &&
    message.generationDurationMs > 0 &&
    outputTokens > 1
  ) {
    tokensPerSecond = ((outputTokens - 1) * 1_000) / message.generationDurationMs
    excludesTtft = true
  } else if (message.durationMs !== undefined && message.durationMs > 0) {
    tokensPerSecond = (outputTokens * 1_000) / message.durationMs
    excludesTtft = false
  }

  if (
    tokensPerSecond === null ||
    !Number.isFinite(tokensPerSecond) ||
    tokensPerSecond < MIN_DISPLAY_TOKENS_PER_SECOND
  ) {
    return null
  }

  return { tokensPerSecond, estimated, excludesTtft }
}

/** Formats a token-per-second value to one decimal place to match duration formatting. */
export const formatTokensPerSecond = (tokensPerSecond: number): string => tokensPerSecond.toFixed(1)
