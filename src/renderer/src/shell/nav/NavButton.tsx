/**
 * NavButton — a single activity-bar icon button. Active shows an accent left
 * border. The icon itself is developer-supplied (see PanelDef.icon).
 */
import type { ReactNode } from 'react'

const noDrag = { WebkitAppRegion: 'no-drag' } as React.CSSProperties

export function NavButton({
  icon,
  label,
  active = false,
  onClick
}: {
  icon: ReactNode
  label: string
  active?: boolean
  onClick?: () => void
}) {
  return (
    <button
      className={`nav-btn${active ? ' nav-btn--active' : ''}`}
      onClick={onClick}
      title={label}
      aria-label={label}
      style={noDrag}
    >
      {icon}
    </button>
  )
}
