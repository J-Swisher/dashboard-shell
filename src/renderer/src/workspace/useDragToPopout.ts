/**
 * Drag a tab outside the window → existing window or new pop-out.
 *
 * Panel ID is captured at mousedown/dragstart (from the tab header via
 * setDragSource) and consumed by dragend. Shared module state because the
 * source is marked from the tab header while the drag is resolved by the
 * workspace-level hook. Also wires receiving a tab forwarded from another window.
 */
import { useEffect, type RefObject } from 'react'
import type { DockviewApi } from 'dockview'
import { useGroupStore } from '../groups'
import { getTab } from './registry'

let _draggingPanelId: string | null = null

/** Called from a tab header's onMouseDown so dragend knows which panel moved. */
export function setDragSource(panelId: string): void {
  _draggingPanelId = panelId
}

export function useDragToPopout(apiRef: RefObject<DockviewApi | null>): void {
  useEffect(() => {
    function onDragStart() {
      // The tab header's mousedown already set _draggingPanelId; only fall back
      // to activePanel if the drag didn't originate from a tab header.
      if (!_draggingPanelId) _draggingPanelId = apiRef.current?.activePanel?.id ?? null
    }

    async function onDragEnd(e: DragEvent) {
      const panelId = _draggingPanelId
      _draggingPanelId = null
      if (!panelId) return

      const outside =
        e.clientX < 0 || e.clientX > window.innerWidth ||
        e.clientY < 0 || e.clientY > window.innerHeight
      if (!outside) return

      const api = apiRef.current
      if (!api) return
      const panel = api.getPanel(panelId)
      if (!panel) return

      const params = panel.api.getParameters<{
        tabId: string
        componentState?: Record<string, unknown>
      }>()
      const tabId = params?.tabId ?? panelId.split('__')[0]
      const def = getTab(tabId)
      const groupId = useGroupStore.getState().panelGroups[panelId]

      // Check if the drag ended over another existing app window.
      const targetWindowId = await window.dashboardApi?.findWindowAt(e.screenX, e.screenY)

      if (targetWindowId != null) {
        // Forward to that window instead of opening a new popout.
        const forwarded = await window.dashboardApi?.forwardTab(targetWindowId, {
          tabId,
          tabTitle: panel.api.title ?? def?.title ?? tabId,
          componentState: params?.componentState ?? {},
          groupId
        })
        if (forwarded) panel.api.close()
      } else {
        // No existing window at the drop position — open a new popout.
        window.dashboardApi
          ?.openPopout({
            tabId,
            tabTitle: panel.api.title ?? def?.title ?? tabId,
            x: e.screenX,
            y: e.screenY,
            componentState: JSON.stringify(params?.componentState ?? {}),
            groupId
          })
          .then(() => panel.api.close())
      }
    }

    document.addEventListener('dragstart', onDragStart)
    document.addEventListener('dragend', onDragEnd)
    return () => {
      document.removeEventListener('dragstart', onDragStart)
      document.removeEventListener('dragend', onDragEnd)
    }
  }, [apiRef])
}

/** Receive a tab payload forwarded from another window. */
export function useTabReceive(apiRef: RefObject<DockviewApi | null>): void {
  useEffect(() => {
    const off = window.dashboardApi?.onTabReceive((tab) => {
      const api = apiRef.current
      if (!api) return
      const panelId = `${tab.tabId}__${Date.now()}`
      api.addPanel({
        id: panelId,
        component: 'default',
        title: tab.tabTitle,
        params: { tabId: tab.tabId, componentState: tab.componentState, groupId: tab.groupId }
      })
      if (tab.groupId) useGroupStore.getState().assignPanel(panelId, tab.groupId)
    })
    return () => off?.()
  }, [apiRef])
}
