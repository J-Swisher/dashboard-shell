/**
 * Footer — full-width status bar (VSCode-style). A structured slot: developers
 * fill it with content from App.tsx (e.g. connection status, clock, build info).
 */
import type { ReactNode } from 'react'

export function Footer({ children }: { children?: ReactNode }) {
  return <footer className="shell-footer">{children}</footer>
}
