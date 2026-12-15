import type { ReactNode } from 'react'
import type { ModelLogoSource } from '@renderer/utils/modelLogos'
import { getModelLogo } from '@renderer/utils/modelLogos'
import styles from './ModelAvatar.module.css'

interface ModelAvatarProps {
  model?: ModelLogoSource
  size?: number
  fallback?: ReactNode
  className?: string
}

const ModelAvatar = ({
  model,
  size = 20,
  fallback,
  className,
}: ModelAvatarProps): React.JSX.Element => {
  const logo = getModelLogo(model)
  const label = model?.name ? model.name.charAt(0) : fallback

  return (
    <span
      className={`${styles.avatar} ${className ?? ''}`}
      style={{ width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.52)}px` }}
    >
      {logo ? <img src={logo} alt="" /> : label}
    </span>
  )
}

export default ModelAvatar
