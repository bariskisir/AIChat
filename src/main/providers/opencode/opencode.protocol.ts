/**
 * Minimal protocol helpers for OpenCode inference requests: client version
 * tracking, per-conversation session identifiers, and the bare tool list.
 */

import { randomBytes } from 'node:crypto'
import { bunFetch } from '../../http/bun.fetch'

/** Update endpoint holding the latest published opencode CLI version (v2 line). */
export const OPENCODE_LATEST_URL = 'https://opencode.ai/update/api/latest/cli/npm'

/** Pinned OpenCode client version used when the update endpoint is unreachable. */
export const DEFAULT_OPENCODE_CLIENT_VERSION = '2.0.29'

/** How long a resolved OpenCode client version stays cached before refetching. */
export const OPENCODE_CLIENT_VERSION_CACHE_TTL_MS = 60 * 60 * 1000

/** Minimal system prompt required by the free-tier OpenCode gateway. */
export const OPENCODE_SYSTEM_PROMPT = '<env>\nWorking directory:</env>'

/** Backwards-compatible alias for the canonical minimal system prompt. */
export const OPENCODE_HARNESS_SYSTEM_PROMPT = OPENCODE_SYSTEM_PROMPT

/** Only the bare tool names are needed; descriptions and schemas are omitted. */
export const OPENCODE_CHAT_TOOLS: Array<Record<string, unknown>> = [
  { name: 'bash' },
  { name: 'edit' },
  { name: 'glob' },
  { name: 'grep' },
  { name: 'read' },
]

/** Backwards-compatible alias for the minimal tool list. */
export const OPENCODE_TOOLS = OPENCODE_CHAT_TOOLS

/** Minimal message shape shared by chat-completions request builders. */
export interface OpencodeMessageLike {
  role: string
  content: string | Array<Record<string, unknown>>
}

/** Extracts plain text from one message content value, preserving stream-significant whitespace. */
const opencodeTextContent = (content: string | Array<Record<string, unknown>>): string => {
  if (typeof content === 'string') return content
  const parts: string[] = []
  for (const part of content) {
    if (part.type === 'text' && typeof part.text === 'string' && part.text) {
      parts.push(part.text)
    }
  }
  return parts.join('\n\n')
}

/**
 * Prepends the minimal OpenCode env system prompt while preserving any
 * app-provided system instructions (for example web-reference or title prompts).
 */
export const applyOpencodeSessionPolicy = <T extends OpencodeMessageLike>(
  messages: readonly T[],
): T[] => {
  const userSystemTexts: string[] = []
  for (const message of messages) {
    if (message.role === 'system') {
      const text =
        typeof message.content === 'string'
          ? message.content.trim()
          : opencodeTextContent(message.content).trim()
      if (text) userSystemTexts.push(text)
    }
  }

  const systemContent =
    userSystemTexts.length > 0
      ? `${OPENCODE_SYSTEM_PROMPT}\n\n# User Instructions\n${userSystemTexts.join('\n\n')}`
      : OPENCODE_SYSTEM_PROMPT

  const nonSystemMessages = messages.filter((message) => message.role !== 'system')

  return [{ role: 'system', content: systemContent } as T, ...nonSystemMessages]
}

/** Backwards-compatible alias kept for the first-message-only policy name. */
export const applyOpencodeFirstMessagePolicy = applyOpencodeSessionPolicy

/** Base62 alphabet used for the random tail of canonical OpenCode session identifiers. */
const SESSION_BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

/** Monotonic counter mixed into the timestamp so identifiers created in the same millisecond differ. */
let sessionCounter = 0
let lastSessionTimestamp = 0

/** In-memory affinity cache: one stable canonical session per local conversation. */
const sessionAffinityCache = new Map<string, string>()

/** Generates one canonical `ses_` identifier with an inverted timestamp prefix. */
const createCanonicalSessionId = (): string => {
  const timestamp = Date.now()
  if (timestamp !== lastSessionTimestamp) {
    lastSessionTimestamp = timestamp
    sessionCounter = 0
  }
  sessionCounter += 1
  const current = BigInt(timestamp) * 0x1000n + BigInt(sessionCounter)
  const inverted = ~current
  const time = Array.from({ length: 6 }, (_, index) =>
    Number((inverted >> BigInt(40 - 8 * index)) & 0xffn)
      .toString(16)
      .padStart(2, '0'),
  ).join('')
  const bytes = randomBytes(14)
  let tail = ''
  for (let index = 0; index < bytes.length; index += 1) {
    const byte = bytes[index]
    if (byte === undefined) continue
    tail += SESSION_BASE62[byte % SESSION_BASE62.length]
  }
  return `ses_${time}${tail}`
}

/**
 * Maps one local conversation to the stable OpenCode session identifier.
 * The identifier is always `ses_` followed by 12 lowercase hex characters
 * (inverted timestamp, matching `ses_<12 hex><14 base62>`) and 14 Base62
 * characters. Identifiers are generated once per conversation and reused
 * so provider routing and prompt caching stay stable.
 */
export const opencodeSessionId = (conversationId?: string | undefined): string => {
  const key = (conversationId ?? '').trim() || 'default'
  const cached = sessionAffinityCache.get(key)
  if (cached) return cached
  const created = createCanonicalSessionId()
  sessionAffinityCache.set(key, created)
  return created
}

interface CachedClientVersion {
  value: string
  expiresAt: number
}

let cachedClientVersion: CachedClientVersion | null = null
let cachedClientVersionPromise: Promise<string> | null = null

/** Resets the cached OpenCode client version, allowing tests to refetch deterministically. */
export const resetOpencodeClientVersionCache = (): void => {
  cachedClientVersion = null
  cachedClientVersionPromise = null
  sessionAffinityCache.clear()
  sessionCounter = 0
  lastSessionTimestamp = 0
}

/** Resolves the OpenCode client version from the update endpoint, cached for one hour. */
export const getOpencodeClientVersion = async (): Promise<string> => {
  if (cachedClientVersion && Date.now() < cachedClientVersion.expiresAt) {
    return cachedClientVersion.value
  }
  if (cachedClientVersionPromise) return cachedClientVersionPromise
  cachedClientVersionPromise = (async (): Promise<string> => {
    let version = DEFAULT_OPENCODE_CLIENT_VERSION
    try {
      const response = await bunFetch(OPENCODE_LATEST_URL, {
        method: 'GET',
        signal: AbortSignal.timeout(10_000),
      })
      if (response.ok) {
        const payload = (await response.json()) as unknown
        const resolved =
          payload && typeof payload === 'object' && !Array.isArray(payload)
            ? (payload as Record<string, unknown>).version
            : ''
        if (typeof resolved === 'string' && resolved.trim()) {
          version = resolved.trim()
        }
      }
    } catch {
      // Fall back to the pinned client version when the registry is unreachable.
    }
    cachedClientVersion = {
      value: version,
      expiresAt: Date.now() + OPENCODE_CLIENT_VERSION_CACHE_TTL_MS,
    }
    return version
  })()
  try {
    return await cachedClientVersionPromise
  } finally {
    cachedClientVersionPromise = null
  }
}

/** Builds the mandatory OpenCode User-Agent header value for one client version. */
export const opencodeUserAgent = (version: string): string => `opencode/latest/${version}/cli`

/** Parameters required to format minimal OpenCode headers. */
export interface OpencodeHeaderOptions {
  version: string
  apiKey?: string | undefined
  conversationId?: string | undefined
  customHeaders?: Record<string, string> | undefined
}

/** Formats the minimal OpenCode header set: versioned User-Agent and one session header. */
export const buildOpencodeHeaders = (options: OpencodeHeaderOptions): Record<string, string> => ({
  'User-Agent': opencodeUserAgent(options.version),
  'x-opencode-session': opencodeSessionId(options.conversationId),
})
