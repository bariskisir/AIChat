import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import styles from './Popover.module.css'

interface PopoverProps {
  open: boolean
  anchorRef: React.RefObject<HTMLElement | null>
  placement?: 'top-start' | 'bottom-start'
  className?: string | undefined
  children: ReactNode
  onClose: () => void
}

const POPOVER_GAP = 6
const VIEWPORT_MARGIN = 8

export const Popover = ({
  open,
  anchorRef,
  placement = 'top-start',
  className,
  children,
  onClose,
}: PopoverProps): React.JSX.Element | null => {
  const popoverRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ left: number; top?: number; bottom?: number } | null>(
    null,
  )

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null)
      return
    }
    const anchor = anchorRef.current
    const popover = popoverRef.current
    if (!anchor || !popover) return
    const rect = anchor.getBoundingClientRect()
    const width = popover.offsetWidth
    const height = popover.offsetHeight
    const maxLeft = Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN)
    const left = Math.min(Math.max(VIEWPORT_MARGIN, rect.left), maxLeft)
    const spaceBelow = window.innerHeight - rect.bottom - VIEWPORT_MARGIN
    const spaceAbove = rect.top - VIEWPORT_MARGIN
    const placeAbove = placement === 'top-start' && spaceAbove >= height
    const fallbackAbove = spaceBelow < height && spaceAbove > spaceBelow

    if (placeAbove || fallbackAbove) {
      setPosition({ left, bottom: window.innerHeight - rect.top + POPOVER_GAP })
      return
    }
    setPosition({ left, top: rect.bottom + POPOVER_GAP })
  }, [anchorRef, open, placement])

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: MouseEvent): void => {
      const target = event.target as Node | null
      if (!target) return
      if (popoverRef.current?.contains(target) || anchorRef.current?.contains(target)) return
      onClose()
    }
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    const handleScroll = (event: Event): void => {
      const target = event.target as Node | null
      if (target && popoverRef.current?.contains(target)) return
      onClose()
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    window.addEventListener('resize', onClose)
    window.addEventListener('scroll', handleScroll, true)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('resize', onClose)
      window.removeEventListener('scroll', handleScroll, true)
    }
  }, [anchorRef, onClose, open])

  if (!open) return null

  return createPortal(
    <div
      ref={popoverRef}
      className={`${styles.popover} ${className ?? ''}`}
      style={
        position
          ? {
              left: `${position.left}px`,
              ...(position.top !== undefined ? { top: `${position.top}px` } : {}),
              ...(position.bottom !== undefined ? { bottom: `${position.bottom}px` } : {}),
            }
          : { left: '-9999px', top: '-9999px' }
      }
    >
      {children}
    </div>,
    document.body,
  )
}
