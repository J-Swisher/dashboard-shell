/**
 * Workspace — the DockviewReact host. The tiling/tabs/pop-out engine; one of
 * the framework's four core features.
 *
 * NO layout persistence: every launch seeds from `bootstrapPanels`. The
 * DockView container carries a `dockview-theme-dark|light` class so every
 * `--dv-*` variable has a defined value (the shell's :root[data-theme]
 * overrides then customize the palette). Removing that class reintroduces the
 * dark-mode "blue background" bug, where uncovered DockView variables fall back
 * to defaults like dodgerblue.
 */
import { useCallback, useRef, useState, type ReactNode } from 'react'
import {
  DockviewReact,
  type DockviewReadyEvent,
  type DockviewApi
} from 'dockview'
import { useGroupStore } from '../groups'
import { useTheme } from '../shell/providers/ThemeProvider'
import { UniversalTab } from './UniversalTab'
import { CustomTabHeader } from './TabHeader'
import { TabBarAddButton } from './TabBarAddButton'
import { bootstrapPanels, type DefaultTab, type InitialTab } from './bootstrap'
import { setWorkspaceApi } from './api'
import { useWorkspaceShortcuts } from './useShortcuts'
import { useDragToPopout, useTabReceive } from './useDragToPopout'

/** Panel content component registered with DockviewReact. */
const components = { default: UniversalTab }

interface WorkspaceProps {
  initialTab?: InitialTab
  defaultTabs?: DefaultTab[]
}

export default function Workspace({ initialTab, defaultTabs }: WorkspaceProps) {
  const apiRef = useRef<DockviewApi | null>(null)
  const [panelCount, setPanelCount] = useState(0)
  const { theme } = useTheme()

  const onReady = useCallback(
    (event: DockviewReadyEvent) => {
      apiRef.current = event.api
      setWorkspaceApi(event.api)

      event.api.onDidAddPanel(() => setPanelCount(event.api.totalPanels))
      event.api.onDidRemovePanel((panel) => {
        setPanelCount(event.api.totalPanels)
        // Drop stale membership so the main process map doesn't leak closed panels.
        useGroupStore.getState().assignPanel(panel.id, null)
      })

      // No persistence — always seed from the initial/default tabs.
      bootstrapPanels(event.api, { initialTab, defaultTabs })
    },
    [initialTab, defaultTabs]
  )

  useWorkspaceShortcuts(apiRef)
  useDragToPopout(apiRef)
  useTabReceive(apiRef)

  return (
    <div className="shell-workspace">
      {panelCount === 0 && <WorkspaceEmpty />}
      <DockviewReact
        className={`shell-dockview dockview-theme-${theme}`}
        components={components}
        defaultTabComponent={CustomTabHeader}
        rightHeaderActionsComponent={TabBarAddButton}
        onReady={onReady}
      />
    </div>
  )
}

/**
 * Shown when no tabs are open. Intentionally blank for now — drop a watermark
 * (VS Code-style key hints, a logo, etc.) inside this container when ready.
 */
function WorkspaceEmpty(): ReactNode {
  return <div className="shell-workspace-empty" />
}
