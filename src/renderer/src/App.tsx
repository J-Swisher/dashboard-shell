/**
 * App — the one file a fork edits to configure the shell.
 *
 * Wire up your panels, menus, header/footer content, and default tabs here. The
 * framework internals live in feature folders: shell/ (chrome + layout),
 * workspace/ (tiling + tabs), groups/ (shared context), datasources/ (data).
 * Register your own tabs and panels here.
 */
import { useMemo } from 'react'
import type { WindowMode } from './types'
import {
  ThemeProvider,
  WindowProvider,
  DashboardLayout,
  WindowLayout,
  WindowControls,
  MenuBar,
  type PanelDef,
  type MenuDef
} from './shell'
import { GroupStoreProvider } from './groups'
import { DevToasts } from './dev'

function resolveWindowMode(): WindowMode {
  const params = window.dashboardApi?.getUrlParams?.() ?? {}
  return params['mode'] === 'popout' ? 'popout' : 'main'
}

// ─── Side panels (nav-bar entries) ───────────────────────────────────────────────
// Developer-supplied. Each PanelDef takes an `icon` (any React node), a `label`,
// and optional `content` (omit for a plain nav button). Empty = no activity bar.

const panels: PanelDef[] = []

// ─── Menu bar ────────────────────────────────────────────────────────────────────
// Ships present-but-blank. Add MenuItemDef entries to each menu's `items` array
// (label, action, accelerator, items for submenus, separator: true for dividers).

const menus: MenuDef[] = [
  { id: 'file', label: 'File', items: [] },
  { id: 'edit', label: 'Edit', items: [] },
  { id: 'view', label: 'View', items: [] },
  { id: 'help', label: 'Help', items: [] }
]

// ─── Shared chrome slots ───────────────────────────────────────────────────────

const headerContent = (
  <>
    <div className="header-left">
      <span className="header-title">Dashboard Framework</span>
      <MenuBar menus={menus} />
    </div>
    <div className="header-right">
      <WindowControls />
    </div>
  </>
)

const footerContent = (
  <>
    <span className="footer-item">Ready</span>
    <span className="footer-separator" />
    <span className="footer-item footer-item--muted">v0.1.0</span>
  </>
)

// ─── Root ──────────────────────────────────────────────────────────────────────

export default function App() {
  const mode = useMemo(resolveWindowMode, [])

  return (
    <ThemeProvider>
      <WindowProvider mode={mode}>
        <GroupStoreProvider>
          {mode === 'main' ? (
            <DashboardLayout
              headerContent={headerContent}
              footerContent={footerContent}
              panels={panels}
              defaultTabs={[]}
            />
          ) : (
            <WindowLayout headerContent={headerContent} footerContent={footerContent} />
          )}
          <DevToasts />
        </GroupStoreProvider>
      </WindowProvider>
    </ThemeProvider>
  )
}
