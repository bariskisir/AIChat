import { Copy, Save } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { useTranslation } from '@renderer/hooks/useTranslation'
import { FloatingMenu, type MenuItem } from '@renderer/ui/DropdownMenu'
import { blobToDataUrl, suggestImageFileName } from '@renderer/utils/image'
import styles from '../MessageBubble.module.css'
import { useImageLightbox } from './ImageLightbox'

interface ImageViewerProps {
  src?: string | undefined
  alt?: string | undefined
  title?: string | undefined
  className?: string | undefined
  width?: string | number | undefined
  height?: string | number | undefined
}

const ImageViewer = ({ src, title, alt, className, width, height }: ImageViewerProps) => {
  const { t } = useTranslation()
  const lightbox = useImageLightbox()
  const entryId = useId()
  const [menuAnchor, setMenuAnchor] = useState<{ x: number; y: number } | null>(null)

  useEffect(() => {
    if (!lightbox || !src) return
    lightbox.register({ id: entryId, src, alt: alt ?? title ?? '' })
    return () => lightbox.unregister(entryId)
  }, [alt, entryId, lightbox, src, title])

  const handleCopyImage = async (imageSrc: string): Promise<void> => {
    try {
      const response = await fetch(imageSrc)
      const blob = await response.blob()
      await navigator.clipboard.write([new ClipboardItem({ [blob.type || 'image/png']: blob })])
    } catch {
      return
    }
  }

  const handleSaveImage = async (imageSrc: string, baseName: string): Promise<void> => {
    try {
      const response = await fetch(imageSrc)
      const blob = await response.blob()
      const dataUrl = await blobToDataUrl(blob)
      await window.app.saveFile(suggestImageFileName(baseName, blob.type), dataUrl)
    } catch {
      return
    }
  }

  if (!src) return null

  const menuItems: MenuItem[] = [
    {
      key: 'save-image',
      label: t('common.saveImage'),
      icon: <Save size={14} />,
      onSelect: () => void handleSaveImage(src, title ?? alt ?? 'image'),
    },
    {
      key: 'copy-image',
      label: t('common.copy'),
      icon: <Copy size={14} />,
      onSelect: () => void handleCopyImage(src),
    },
    {
      key: 'copy-url',
      label: t('common.copyImageSource'),
      icon: <Copy size={14} />,
      onSelect: () => void navigator.clipboard.writeText(src),
    },
  ]

  return (
    <>
      <button
        type="button"
        className={styles.imageButton}
        aria-label={title || alt || t('common.previewImage')}
        onClick={() => lightbox?.open(entryId)}
      >
        <img
          src={src}
          alt={alt ?? ''}
          title={title}
          width={width}
          height={height}
          className={`${styles.markdownImage} ${className ?? ''}`}
          onContextMenu={(event) => {
            event.preventDefault()
            event.stopPropagation()
            setMenuAnchor({ x: event.clientX, y: event.clientY })
          }}
        />
      </button>
      <FloatingMenu
        open={menuAnchor !== null}
        anchor={menuAnchor}
        items={menuItems}
        onClose={() => setMenuAnchor(null)}
      />
    </>
  )
}

export default ImageViewer
