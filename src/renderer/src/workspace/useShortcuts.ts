/**
 * Workspace keyboard shortcuts: Ctrl/Cmd+W closes the active tab, Ctrl/Cmd+T
 * opens a new tab (the first registered tab, or `welcome` if present).
 *
 * These are framework-level shortcuts independent of the menu bar. Menu items
 * that declare their own `accelerator` are handled separately by the menu
 * accelerator system (shell/header/menu/accelerators.ts).
 */
import { useEffect, type RefObject } from 'react'
import type { DockviewApi } from 'dockview'
import { openTab } from './api'
import { getAllTabs, getTab } from './registry'

export function useWorkspaceShortcuts(apiRef: RefObject<DockviewApi | null>): void {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey)) return
      if (e.key === 'w') {
        const active = apiRef.current?.activePanel
        if (active) { e.preventDefault(); active.api.close() }
      }
      if (e.key === 't') {
        e.preventDefault()
        const fallback = getTab('welcome') ? 'welcome' : getAllTabs()[0]?.id
        if (fallback) openTab(fallback)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [apiRef])
}
