/**
 * Workspace bootstrap — seeds panels when the workspace first becomes ready.
 *
 * A single `initialTab` (pop-out windows) takes precedence; otherwise each of
 * `defaultTabs` is opened. NOTE: there is intentionally NO layout persistence —
 * every launch starts from this bootstrap. Seeded group membership is applied
 * through the store so it stays authoritative.
 */
import type { DockviewApi } from 'dockview'
import { useGroupStore } from '../groups'
import { getTab } from './registry'
import { devWarn } from '../dev/devWarn'

export interface InitialTab {
  tabId: string
  tabTitle: string
  componentState?: Record<string, unknown>
  groupId?: string
}

export interface DefaultTab {
  tabId: string
  title?: string
  groupId?: string
}

export function bootstrapPanels(
  api: DockviewApi,
  { initialTab, defaultTabs }: { initialTab?: InitialTab; defaultTabs?: DefaultTab[] }
): void {
  if (initialTab) {
    const { tabId, tabTitle, componentState, groupId } = initialTab
    const def = getTab(tabId)
    const panelId = `${tabId}__popout`
    api.addPanel({
      id: panelId,
      component: 'default',
      title: tabTitle ?? def?.title ?? tabId,
      params: { tabId, componentState, groupId }
    })
    if (groupId) useGroupStore.getState().assignPanel(panelId, groupId)
    return
  }

  for (const dt of defaultTabs ?? []) {
    const def = getTab(dt.tabId)
    if (!def) { devWarn('tab', `defaultTab "${dt.tabId}" not registered`); continue }
    const panelId = `${dt.tabId}__default`
    api.addPanel({
      id: panelId,
      component: 'default',
      title: dt.title ?? def.title,
      params: { tabId: dt.tabId, groupId: dt.groupId }
    })
    if (dt.groupId) useGroupStore.getState().assignPanel(panelId, dt.groupId)
  }
}
