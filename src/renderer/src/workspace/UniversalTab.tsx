/**
 * UniversalTab — resolves the registered component from `params.tabId` and
 * feeds it the panel's current group (from the store — the single source of
 * truth for membership).
 */
import type { IDockviewPanelProps } from 'dockview'
import { useGroupStore } from '../groups'
import { getTab } from './registry'

export type UniversalTabParams = {
  tabId: string
  groupId?: string
  componentState?: Record<string, unknown>
}

export function UniversalTab({ params, api }: IDockviewPanelProps<UniversalTabParams>) {
  const groupId = useGroupStore((s) => s.panelGroups[api.id])
  const def = getTab(params.tabId)
  if (!def) {
    return (
      <div className="shell-tab-error">
        Unknown tab: <code>{params.tabId}</code>
      </div>
    )
  }
  const Component = def.component
  return <Component tabId={params.tabId} groupId={groupId} componentState={params.componentState} />
}
