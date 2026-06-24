/**
 * Workspace API — open/focus/close tabs from anywhere (side panels, menus,
 * shortcuts). One DockviewApi is registered per window when the Workspace
 * becomes ready.
 */
import type { DockviewApi } from 'dockview'
import { useGroupStore } from '../groups'
import { getTab } from './registry'
import { devWarn } from '../dev/devWarn'

let _workspaceApi: DockviewApi | null = null

export function setWorkspaceApi(api: DockviewApi | null): void {
  _workspaceApi = api
}

export function getWorkspaceApi(): DockviewApi | null {
  return _workspaceApi
}

export function openTab(
  tabId: string,
  opts?: { title?: string; groupId?: string; componentState?: Record<string, unknown> }
): void {
  const api = _workspaceApi
  if (!api) { devWarn('workspace', 'not ready — openTab() called before the workspace mounted'); return }
  const def = getTab(tabId)
  if (!def) { devWarn('tab', `no tab registered: "${tabId}"`); return }

  const panelId = `${tabId}__${Date.now()}`
  api.addPanel({
    id: panelId,
    component: 'default',
    title: opts?.title ?? def.title,
    params: { tabId, groupId: opts?.groupId, componentState: opts?.componentState }
  })

  if (opts?.groupId) useGroupStore.getState().assignPanel(panelId, opts.groupId)
}

/** Bring an existing panel to the front (used by the Groups panel member list). */
export function focusPanel(panelId: string): void {
  _workspaceApi?.getPanel(panelId)?.api.setActive()
}

/** Close the currently active tab (used by shortcuts / menu items). */
export function closeActiveTab(): void {
  _workspaceApi?.activePanel?.api.close()
}
