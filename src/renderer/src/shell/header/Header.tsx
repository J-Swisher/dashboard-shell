/**
 * Header — full-width top bar and the Electron drag region. Interactive
 * children (buttons, inputs, the menu bar) must opt out of dragging with
 * style={{ WebkitAppRegion: 'no-drag' }} (the chrome components already do).
 */
import type { ReactNode } from 'react'

export function Header({ children, compact = false }: { children?: ReactNode; compact?: boolean }) {
  return (
    <header
      className="shell-header"
      style={{
        height: compact ? 'var(--shell-header-height-compact)' : 'var(--shell-header-height)',
        // @ts-expect-error electron drag region
        WebkitAppRegion: 'drag'
      }}
    >
      {children}
    </header>
  )
}
