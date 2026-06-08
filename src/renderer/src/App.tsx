/**
 * App — the one file a fork edits to configure the shell.
 *
 * Wire up your panels, header/footer content, and default tabs here. The
 * framework internals live in three files: shell.tsx (chrome + layout),
 * workspace.tsx (tabs), groups.tsx (cross-tab state). Demo content is in
 * examples.tsx — delete it and register your own.
 */
import { useMemo } from 'react'
import type { WindowMode } from './types'
import {
  ThemeProvider,
  WindowProvider,
  DashboardLayout,
  WindowLayout,
  WindowControls,
  IconWorkspace,
  IconGroups,
  IconComponents,
  IconSettings,
  type PanelDef
} from './shell'
import { GroupStoreProvider } from './groups'
// Importing examples registers the demo tabs (Welcome, Group Context) at load.
import { GroupsPanel, ComponentsPanel, SettingsPanel } from './examples'

function resolveWindowMode(): WindowMode {
  const params = window.dashboardApi?.getUrlParams?.() ?? {}
  return params['mode'] === 'popout' ? 'popout' : 'main'
}

// ─── Side panels (nav-bar entries) ───────────────────────────────────────────────

const panels: PanelDef[] = [
  { id: 'workspace',  icon: <IconWorkspace />,  label: 'Workspace' },
  { id: 'groups',     icon: <IconGroups />,     label: 'Groups',     content: <GroupsPanel /> },
  { id: 'components', icon: <IconComponents />, label: 'Components', content: <ComponentsPanel /> },
  { id: 'settings',   icon: <IconSettings />,   label: 'Settings',   content: <SettingsPanel /> }
]

// ─── Shared chrome slots ───────────────────────────────────────────────────────

const headerContent = (
  <>
    <div className="header-left">
      <span className="header-title">Dashboard Framework</span>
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
              defaultTabs={[{ tabId: 'welcome' }]}
            />
          ) : (
            <WindowLayout headerContent={headerContent} footerContent={footerContent} />
          )}
        </GroupStoreProvider>
      </WindowProvider>
    </ThemeProvider>
  )
}
