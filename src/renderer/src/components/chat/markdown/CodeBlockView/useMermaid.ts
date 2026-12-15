import { useEffect, useState } from 'react'
import { useTheme } from '@renderer/hooks/useTheme'

export interface MermaidEngine {
  initialize: (config: Record<string, unknown>) => void
  parse: (text: string) => Promise<unknown>
  render: (id: string, text: string, container?: HTMLElement) => Promise<{ svg: string }>
}

let mermaidEnginePromise: Promise<MermaidEngine> | null = null

const fetchMermaidEngine = (): Promise<MermaidEngine> => {
  if (!mermaidEnginePromise) {
    mermaidEnginePromise = import('mermaid')
      .then((module) => (module.default ?? module) as unknown as MermaidEngine)
      .catch((error) => {
        mermaidEnginePromise = null
        throw error
      })
  }
  return mermaidEnginePromise
}

const resolveMermaidTheme = (theme: 'dark' | 'light'): 'dark' | 'default' =>
  theme === 'dark' ? 'dark' : 'default'

export const useMermaid = (): {
  mermaid: MermaidEngine | null
  isLoading: boolean
  error: string | null
  forceRenderKey: number
} => {
  const { theme } = useTheme()
  const [engine, setEngine] = useState<MermaidEngine | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [forceRenderKey, setForceRenderKey] = useState(0)

  useEffect(() => {
    let active = true

    void (async () => {
      try {
        setIsLoading(true)
        const loaded = await fetchMermaidEngine()
        if (!active) return

        loaded.initialize({
          startOnLoad: false,
          theme: resolveMermaidTheme(theme),
        })

        setEngine(loaded)
        setForceRenderKey((prev) => prev + 1)
        setError(null)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Mermaid engine could not be started')
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    })()

    return () => {
      active = false
    }
  }, [theme])

  return { mermaid: engine, isLoading, error, forceRenderKey }
}
