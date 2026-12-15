export const SIDEBAR_WIDTH_LIMITS = { min: 140, max: 420, default: 190 } as const

export interface SidebarState {
  open: boolean
  width?: number | undefined
}
