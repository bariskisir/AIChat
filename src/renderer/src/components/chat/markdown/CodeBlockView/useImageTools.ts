import type { RefObject } from 'react'
import { useCallback, useEffect, useRef } from 'react'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { useTheme } from '@renderer/hooks/useTheme'
import { useToast } from '@renderer/ui/Toast'
import { svgPngBlobFrom, svgXmlBlobFrom } from '@renderer/utils/image'

export interface ImageToolsOptions {
  prefix: string
  imgSelector: string
  enableDrag?: boolean
  enableWheelZoom?: boolean
}

export const createWheelZoomHandler = (
  container: HTMLElement,
  zoom: (delta: number) => void,
): ((event: WheelEvent) => void) => {
  return (event: WheelEvent) => {
    if ((event.ctrlKey || event.metaKey) && event.target) {
      if (container.contains(event.target as Node)) {
        event.preventDefault()
        zoom(event.deltaY < 0 ? 0.1 : -0.1)
      }
    }
  }
}

export const useImageTools = (
  containerRef: RefObject<HTMLDivElement | null>,
  options: ImageToolsOptions,
): {
  pan: (dx: number, dy: number, absolute?: boolean) => void
  zoom: (delta: number, absolute?: boolean) => void
  copy: () => Promise<void>
  download: (format: 'svg' | 'png') => Promise<void>
} => {
  const transformRef = useRef({ scale: 1, x: 0, y: 0 })
  const { imgSelector, prefix, enableDrag, enableWheelZoom } = options
  const { t } = useTranslation()
  const { showError, showSuccess } = useToast()
  const { theme } = useTheme()

  const getImgElement = useCallback(() => {
    if (!containerRef.current) return null

    const shadowRoot = containerRef.current.shadowRoot
    if (shadowRoot) {
      return shadowRoot.querySelector(imgSelector) as SVGElement | null
    }

    return containerRef.current.querySelector(imgSelector) as SVGElement | null
  }, [containerRef, imgSelector])

  const getCleanImgElement = useCallback((): SVGElement | null => {
    const imgElement = getImgElement()
    if (!imgElement) return null

    const clonedElement = imgElement.cloneNode(true) as SVGElement
    clonedElement.style.transform = ''
    clonedElement.style.transformOrigin = ''
    return clonedElement
  }, [getImgElement])

  const getCurrentPosition = useCallback(() => {
    const imgElement = getImgElement()
    if (!imgElement) return transformRef.current

    const transform = imgElement.style.transform
    if (!transform || transform === 'none') return transformRef.current

    const matrix = new DOMMatrix(transform)
    return { x: matrix.m41, y: matrix.m42 }
  }, [getImgElement])

  const applyTransform = useCallback(
    (element: SVGElement | null, x: number, y: number, scale: number) => {
      if (!element) return
      element.style.transformOrigin = 'top left'
      element.style.transform = `translate(${x}px, ${y}px) scale(${scale})`
    },
    [],
  )

  const pan = useCallback(
    (dx: number, dy: number, absolute = false) => {
      const currentPos = getCurrentPosition()
      const newX = absolute ? dx : currentPos.x + dx
      const newY = absolute ? dy : currentPos.y + dy

      transformRef.current.x = newX
      transformRef.current.y = newY

      applyTransform(getImgElement(), newX, newY, transformRef.current.scale)
    },
    [getCurrentPosition, getImgElement, applyTransform],
  )

  useEffect(() => {
    if (!enableDrag || !containerRef.current) return

    const container = containerRef.current
    const startPos = { x: 0, y: 0 }

    const handleMouseMove = (e: MouseEvent) => {
      const dx = e.clientX - startPos.x
      const dy = e.clientY - startPos.y

      const newX = transformRef.current.x + dx
      const newY = transformRef.current.y + dy

      applyTransform(getImgElement(), newX, newY, transformRef.current.scale)
      e.preventDefault()
    }

    const handleMouseUp = (e: MouseEvent) => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)

      container.style.cursor = 'default'

      const dx = e.clientX - startPos.x
      const dy = e.clientY - startPos.y
      transformRef.current.x += dx
      transformRef.current.y += dy
    }

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return

      const currentPos = getCurrentPosition()
      transformRef.current.x = currentPos.x
      transformRef.current.y = currentPos.y

      startPos.x = e.clientX
      startPos.y = e.clientY

      container.style.cursor = 'grabbing'
      e.preventDefault()

      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
    }

    container.addEventListener('mousedown', handleMouseDown)

    return () => {
      container.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [containerRef, getImgElement, applyTransform, getCurrentPosition, enableDrag])

  const zoom = useCallback(
    (delta: number, absolute = false) => {
      const newScale = absolute
        ? Math.max(0.1, Math.min(3, delta))
        : Math.max(0.1, Math.min(3, transformRef.current.scale + delta))

      transformRef.current.scale = newScale

      applyTransform(getImgElement(), transformRef.current.x, transformRef.current.y, newScale)
    },
    [getImgElement, applyTransform],
  )

  useEffect(() => {
    if (!enableWheelZoom || !containerRef.current) return

    const container = containerRef.current
    const handleWheel = createWheelZoomHandler(container, zoom)

    container.addEventListener('wheel', handleWheel, { passive: false })
    return () => container.removeEventListener('wheel', handleWheel)
  }, [containerRef, zoom, enableWheelZoom])

  const copy = useCallback(async () => {
    try {
      const imgElement = getCleanImgElement()
      if (!imgElement) return

      const blob = await svgPngBlobFrom(imgElement)
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      showSuccess(t('common.copied'))
    } catch {
      showError(t('codeBlock.copy.failed'))
    }
  }, [getCleanImgElement, showError, showSuccess, t])

  const download = useCallback(
    async (format: 'svg' | 'png') => {
      try {
        const imgElement = getCleanImgElement()
        if (!imgElement) return

        const timestamp = Date.now()

        if (format === 'svg') {
          const blob = svgXmlBlobFrom(imgElement)
          const url = URL.createObjectURL(blob)
          triggerDownload(url, `${prefix}-${timestamp}.svg`)
          URL.revokeObjectURL(url)
        } else {
          const blob = await svgPngBlobFrom(imgElement)
          const pngUrl = URL.createObjectURL(blob)
          triggerDownload(pngUrl, `${prefix}-${timestamp}.png`)
          URL.revokeObjectURL(pngUrl)
        }
      } catch {
        showError(t('codeBlock.download.failed'))
      }
    },
    [getCleanImgElement, prefix, showError, t],
  )

  useEffect(() => {
    void theme
    pan(0, 0, true)
    zoom(1, true)
  }, [pan, zoom, theme])

  return { zoom, pan, copy, download }
}

const triggerDownload = (url: string, filename: string): void => {
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
}
