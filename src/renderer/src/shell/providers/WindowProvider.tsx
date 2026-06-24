/**
 * Window mode — main vs pop-out, plus the URL params the main process passed
 * when opening this window.
 */
import { createContext, useContext, type ReactNode } from 'react'
import type { WindowMode } from '../../types'

interface WindowContextValue {
  mode: WindowMode
  isMain: boolean
  isPopout: boolean
  urlParams: Record<string, string>
}

const WindowContext = createContext<WindowContextValue | null>(null)

export function WindowProvider({ mode, children }: { mode: WindowMode; children: ReactNode }) {
  const urlParams = window.dashboardApi?.getUrlParams?.() ?? {}
  return (
    <WindowContext.Provider
      value={{ mode, isMain: mode === 'main', isPopout: mode === 'popout', urlParams }}
    >
      {children}
    </WindowContext.Provider>
  )
}

export function useWindow(): WindowContextValue {
  const ctx = useContext(WindowContext)
  if (!ctx) throw new Error('useWindow must be used within WindowProvider')
  return ctx
}
