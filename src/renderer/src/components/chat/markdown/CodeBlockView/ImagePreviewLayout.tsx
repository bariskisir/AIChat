import { memo, useImperativeHandle } from 'react'
import { Spinner } from '@renderer/ui/Feedback'
import styles from '../../MessageBubble.module.css'
import type { BasicPreviewHandles } from './types'
import { useImageTools } from './useImageTools'

interface ImagePreviewLayoutProps {
  children: React.ReactNode
  ref?: React.RefObject<BasicPreviewHandles | null> | undefined
  imageRef: React.RefObject<HTMLDivElement | null>
  source: string
  loading?: boolean | undefined
  error?: string | null | undefined
}

const ImagePreviewLayout = ({
  children,
  ref,
  imageRef,
  source,
  loading,
  error,
}: ImagePreviewLayoutProps) => {
  const { copy, download } = useImageTools(imageRef, {
    imgSelector: 'svg',
    prefix: source ?? 'svg',
    enableDrag: true,
    enableWheelZoom: true,
  })

  useImperativeHandle(ref, () => {
    return {
      copy,
      download,
    }
  })

  return (
    <div role="alert" className={styles.previewContainer}>
      {loading && (
        <div className={styles.previewLoading}>
          <Spinner size={18} />
        </div>
      )}
      {error && <div className={styles.previewError}>{error}</div>}
      {children}
    </div>
  )
}

export default memo(ImagePreviewLayout)
