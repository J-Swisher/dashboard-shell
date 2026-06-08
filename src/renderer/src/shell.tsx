/**
 * Shell — the window chrome and layout frame.
 *
 * One file owns everything around the workspace:
 *   • ThemeProvider / useTheme    — dark/light theme, persisted to localStorage
 *   • WindowProvider / useWindow  — main vs pop-out window mode + URL params
 *   • Header / Footer / NavBar / NavButton / SidePanel / WindowControls — chrome
 *   • icons                       — nav-bar SVG icons
 *   • DashboardLayout             — main window: header / (nav | panel | workspace) / footer
 *   • WindowLayout                — pop-out window: header / workspace / footer
 *
 * Everything here is the empty shell: developers fill the slots from App.tsx.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode
} from 'react'
import Workspace from './workspace'
import type { Theme, WindowMode } from './types'

// ═══ Theme ═══════════════════════════════════════════════════════════════════

interface ThemeContextValue {
  theme: Theme
  toggleTheme: () => void
  setTheme: (t: Theme) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)
const THEME_STORAGE_KEY = 'dashboard-theme'

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    if (stored === 'light' || stored === 'dark') return stored
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem(THEME_STORAGE_KEY, theme)
    window.dashboardApi?.broadcastTheme(theme)
  }, [theme])

  // Apply theme changes broadcast from other windows.
  useEffect(() => {
    return window.dashboardApi?.onThemeChange((t) => {
      if (t === 'dark' || t === 'light') setThemeState(t)
    })
  }, [])

  const setTheme = (t: Theme) => setThemeState(t)
  const toggleTheme = () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'))

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}

// ═══ Window mode ═══════════════════════════════════════════════════════════════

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

// ═══ Chrome ═══════════════════════════════════════════════════════════════════

const noDrag = { WebkitAppRegion: 'no-drag' } as React.CSSProperties

/**
 * Full-width top bar. The outer element is the Electron drag region; interactive
 * children (buttons, inputs) must opt out with style={{ WebkitAppRegion: 'no-drag' }}.
 */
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

/** Full-width status bar at the bottom, VSCode-style. */
export function Footer({ children }: { children?: ReactNode }) {
  return <footer className="shell-footer">{children}</footer>
}

/** The narrow icon column on the left (VSCode activity bar). Items are supplied by the layout. */
export function NavBar({ top, bottom }: { top?: ReactNode; bottom?: ReactNode }) {
  return (
    <nav className="shell-navbar">
      <div className="shell-navbar__top">{top}</div>
      <div className="shell-navbar__bottom">{bottom}</div>
    </nav>
  )
}

/** A single activity-bar icon button. Active shows an accent left border. */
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

/** Window minimize / maximize / close controls. */
export function WindowControls() {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    window.dashboardApi?.isMaximized().then(setMaximized)
    const onResize = () => window.dashboardApi?.isMaximized().then(setMaximized)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  async function handleMaximize() {
    await window.dashboardApi?.maximize()
    setMaximized((await window.dashboardApi?.isMaximized()) ?? false)
  }

  return (
    <div className="wc" style={noDrag}>
      <button className="wc__btn" style={noDrag} onClick={() => window.dashboardApi?.minimize()} aria-label="Minimize">
        <svg width="10" height="1" viewBox="0 0 10 1" fill="currentColor"><rect width="10" height="1" /></svg>
      </button>
      <button className="wc__btn" style={noDrag} onClick={handleMaximize} aria-label={maximized ? 'Restore' : 'Maximize'}>
        {maximized ? (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1"><path d="M3 0h7v7M0 3h7v7H0V3z" /></svg>
        ) : (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1"><rect x=".5" y=".5" width="9" height="9" /></svg>
        )}
      </button>
      <button className="wc__btn wc__btn--close" style={noDrag} onClick={() => window.dashboardApi?.close()} aria-label="Close">
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.1"><path d="M1 1l8 8M9 1L1 9" /></svg>
      </button>
    </div>
  )
}

/**
 * Resizable side panel that slides out from the left (VSCode explorer style).
 * Open state is controlled externally (nav click / Ctrl+B). Width persists.
 */
export function SidePanel({
  open,
  children,
  defaultWidth = 240,
  minWidth = 140,
  maxWidth = 600
}: {
  open: boolean
  children?: ReactNode
  defaultWidth?: number
  minWidth?: number
  maxWidth?: number
}) {
  const STORAGE_KEY = 'shell-sidepanel-width'
  const [width, setWidth] = useState<number>(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? Math.max(minWidth, Math.min(maxWidth, parseInt(stored, 10))) : defaultWidth
  })

  const dragging = useRef(false)
  const startX = useRef(0)
  const startWidth = useRef(0)

  const onMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!dragging.current) return
      const next = Math.max(minWidth, Math.min(maxWidth, startWidth.current + (e.clientX - startX.current)))
      setWidth(next)
    },
    [minWidth, maxWidth]
  )

  const onMouseUp = useCallback(() => {
    if (!dragging.current) return
    dragging.current = false
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    localStorage.setItem(STORAGE_KEY, String(width))
  }, [width])

  useEffect(() => {
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [onMouseMove, onMouseUp])

  function startDrag(e: React.MouseEvent) {
    dragging.current = true
    startX.current = e.clientX
    startWidth.current = width
    document.body.style.cursor = 'ew-resize'
    document.body.style.userSelect = 'none'
    e.preventDefault()
  }

  return (
    <div
      className="shell-sidepanel"
      style={{
        width: open ? width : 0,
        minWidth: open ? minWidth : 0,
        overflow: 'hidden',
        flexShrink: 0,
        position: 'relative',
        transition: dragging.current ? 'none' : 'width 150ms ease'
      }}
      aria-hidden={!open}
    >
      <div style={{ width, height: '100%', overflow: 'hidden' }}>{children}</div>
      {open && <div className="shell-sidepanel__resize-handle" onMouseDown={startDrag} title="Drag to resize" />}
    </div>
  )
}

// ═══ Nav-bar icons ═══════════════════════════════════════════════════════════

export function IconWorkspace() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="8" height="11" rx="1" />
      <rect x="13" y="3" width="8" height="5" rx="1" />
      <rect x="13" y="10" width="8" height="11" rx="1" />
      <rect x="3" y="16" width="8" height="5" rx="1" />
    </svg>
  )
}

export function IconGroups() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <circle cx="9" cy="7" r="4" />
      <path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      <path d="M21 21v-2a4 4 0 0 0-3-3.85" />
    </svg>
  )
}

export function IconComponents() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <rect x="3" y="3" width="7" height="7" />
      <rect x="14" y="3" width="7" height="7" />
      <rect x="14" y="14" width="7" height="7" />
      <rect x="3" y="14" width="7" height="7" />
    </svg>
  )
}

export function IconSettings() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  )
}

// ═══ Layouts ═══════════════════════════════════════════════════════════════════

export interface PanelDef {
  id: string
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
  defaultTabs?: Array<{ tabId: string; title?: string }>
}

/** Main window layout: header / (nav | side panel | workspace) / footer. */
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

/**
 * Pop-out window layout: header / workspace / footer (no nav or side panels).
 * The workspace bootstraps with the tab that was popped out.
 */
export function WindowLayout({
  headerContent,
  footerContent
}: {
  headerContent?: ReactNode
  footerContent?: ReactNode
}) {
  const { urlParams } = useWindow()
  const tabId = urlParams['tabId'] ?? null
  const tabTitle = urlParams['tabTitle'] ?? 'Tab'
  const groupId = urlParams['groupId'] ?? undefined
  const componentState = urlParams['componentState'] ? JSON.parse(urlParams['componentState']) : {}

  return (
    <div className="shell-root shell-root--popout">
      <Header compact>{headerContent}</Header>
      <div className="shell-body shell-body--popout">
        <Workspace initialTab={tabId ? { tabId, tabTitle, componentState, groupId } : undefined} />
      </div>
      <Footer>{footerContent}</Footer>
    </div>
  )
}
