/**
 * NavBar — the narrow icon column on the left (VSCode activity bar). Items are
 * supplied by the layout from the developer-configured panel list.
 */
import type { ReactNode } from 'react'

export function NavBar({ top, bottom }: { top?: ReactNode; bottom?: ReactNode }) {
  return (
    <nav className="shell-navbar">
      <div className="shell-navbar__top">{top}</div>
      <div className="shell-navbar__bottom">{bottom}</div>
    </nav>
  )
}
