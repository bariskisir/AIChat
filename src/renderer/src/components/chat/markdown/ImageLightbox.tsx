import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import styles from './ImageLightbox.module.css'

interface LightboxEntry {
  id: string
  src: string
  alt: string
}

interface ImageLightboxContextValue {
  register: (entry: LightboxEntry) => void
  unregister: (id: string) => void
  open: (id: string) => void
}

const ImageLightboxContext = createContext<ImageLightboxContextValue | null>(null)

export const useImageLightbox = (): ImageLightboxContextValue | null =>
  useContext(ImageLightboxContext)

export const ImageLightboxProvider = ({ children }: PropsWithChildren): React.JSX.Element => {
  const [entries, setEntries] = useState<LightboxEntry[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)

  const register = useCallback((entry: LightboxEntry): void => {
    setEntries((current) => [...current.filter((item) => item.id !== entry.id), entry])
  }, [])

  const unregister = useCallback((id: string): void => {
    setEntries((current) => current.filter((item) => item.id !== id))
    setActiveId((current) => (current === id ? null : current))
  }, [])

  const open = useCallback((id: string): void => {
    setActiveId(id)
  }, [])

  const value = useMemo(() => ({ register, unregister, open }), [open, register, unregister])

  const activeIndex = entries.findIndex((entry) => entry.id === activeId)
  const active = activeIndex >= 0 ? entries[activeIndex] : null
  const hasMultiple = entries.length > 1

  const step = useCallback(
    (delta: number): void => {
      if (entries.length === 0 || activeIndex < 0) return
      const nextIndex = (activeIndex + delta + entries.length) % entries.length
      const next = entries[nextIndex]
      if (next) setActiveId(next.id)
    },
    [activeIndex, entries],
  )

  useEffect(() => {
    if (!active) return
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setActiveId(null)
      if (event.key === 'ArrowLeft') step(-1)
      if (event.key === 'ArrowRight') step(1)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [active, step])

  return (
    <ImageLightboxContext.Provider value={value}>
      {children}
      {active &&
        createPortal(
          <div
            className={styles.overlay}
            role="dialog"
            aria-modal="true"
            aria-label={active.alt || 'Image preview'}
          >
            <button
              type="button"
              className={styles.backdrop}
              aria-label="Close"
              onClick={() => setActiveId(null)}
            />
            <button
              type="button"
              className={styles.close}
              aria-label="Close"
              onClick={() => setActiveId(null)}
            >
              <X size={20} />
            </button>
            {hasMultiple && (
              <button
                type="button"
                className={`${styles.nav} ${styles.navPrevious}`}
                aria-label="Previous image"
                onClick={(event) => {
                  event.stopPropagation()
                  step(-1)
                }}
              >
                <ChevronLeft size={26} />
              </button>
            )}
            <img className={styles.image} src={active.src} alt={active.alt} />
            {hasMultiple && (
              <button
                type="button"
                className={`${styles.nav} ${styles.navNext}`}
                aria-label="Next image"
                onClick={(event) => {
                  event.stopPropagation()
                  step(1)
                }}
              >
                <ChevronRight size={26} />
              </button>
            )}
            {hasMultiple && (
              <span className={styles.counter}>
                {activeIndex + 1} / {entries.length}
              </span>
            )}
          </div>,
          document.body,
        )}
    </ImageLightboxContext.Provider>
  )
}
