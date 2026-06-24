/**
 * DashboardLayout — the main window frame:
 *   header / (nav | side panel | workspace) / footer
 *
 * Structure is fixed; developers fill the slots. The nav bar and side panels
 * are driven by the developer-supplied `panels` list (icons included).
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import Workspace from '../../workspace/Workspace'
import type { DefaultTab } from '../../workspace'
import { Header } from '../header/Header'
import { Footer } from '../footer/Footer'
import { NavBar } from '../nav/NavBar'
import { NavButton } from '../nav/NavButton'
import { SidePanel } from '../nav/SidePanel'

export interface PanelDef {
  id: string
  /** Developer-supplied activity-bar icon (any React node). */
  icon: ReactNode
  label: string
  /** Side-panel content. Omit to make this a "home" button that closes the panel. */
  content?: ReactNode
}

interface DashboardLayoutProps {
  headerContent?: ReactNode
  footerContent?: ReactNode
  panels?: PanelDef[]
  navBottomItems?: ReactNode
  defaultTabs?: DefaultTab[]
}

export function DashboardLayout({
  headerContent,
  footerContent,
  panels = [],
  navBottomItems,
  defaultTabs
}: DashboardLayoutProps) {
  const [panelOpen, setPanelOpen] = useState(false)
  const [activePanelId, setActivePanelId] = useState<string | null>(null)

  // Ref so togglePanel doesn't need panelOpen/activePanelId in its deps.
  const stateRef = useRef({ panelOpen, activePanelId })
  stateRef.current = { panelOpen, activePanelId }

  function handleNavSelect(id: string) {
    const panel = panels.find((p) => p.id === id)
    if (!panel?.content) {
      // No content → workspace/home button: always collapse.
      setPanelOpen(false)
      setActivePanelId(null)
      return
    }
    if (activePanelId === id && panelOpen) {
      setPanelOpen(false)
    } else {
      setActivePanelId(id)
      setPanelOpen(true)
    }
  }

  const togglePanel = useCallback(() => {
    const contentPanels = panels.filter((p) => p.content)
    if (contentPanels.length === 0) return
    const { panelOpen: open, activePanelId: active } = stateRef.current
    if (!open && !contentPanels.some((p) => p.id === active)) {
      setActivePanelId(contentPanels[0]?.id ?? null)
    }
    setPanelOpen((prev) => !prev)
  }, [panels])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
        e.preventDefault()
        togglePanel()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [togglePanel])

  useEffect(() => {
    function onOpenPanel(e: Event) {
      const id = (e as CustomEvent<string>).detail
      const panel = panels.find((p) => p.id === id)
      if (!panel?.content) return
      setActivePanelId(id)
      setPanelOpen(true)
    }
    window.addEventListener('open-nav-panel', onOpenPanel)
    return () => window.removeEventListener('open-nav-panel', onOpenPanel)
  }, [panels])

  const activePanel = panels.find((p) => p.id === activePanelId)
  const hasContentPanels = panels.some((p) => p.content)

  return (
    <div className="shell-root">
      <Header>{headerContent}</Header>

      <div className="shell-body">
        {panels.length > 0 && (
          <NavBar
            top={panels.map((p) => (
              <NavButton
                key={p.id}
                icon={p.icon}
                label={p.label}
                active={p.content ? panelOpen && activePanelId === p.id : !panelOpen}
                onClick={() => handleNavSelect(p.id)}
              />
            ))}
            bottom={navBottomItems}
          />
        )}

        {hasContentPanels && <SidePanel open={panelOpen}>{activePanel?.content}</SidePanel>}

        <Workspace defaultTabs={defaultTabs} />
      </div>

      <Footer>{footerContent}</Footer>
    </div>
  )
}
