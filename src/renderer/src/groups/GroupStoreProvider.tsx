/**
 * GroupStoreProvider — hydrates the group store from the main process (the
 * source of truth, so new windows pick up existing state) and wires the IPC
 * subscriptions that keep every window in sync.
 */
import { createContext, useEffect, useRef, type ReactNode } from 'react'
import { useGroupStore } from './store'

const GroupStoreContext = createContext<true | null>(null)

export function GroupStoreProvider({ children }: { children: ReactNode }) {
  const { _applyGroupDef, _removeGroupDef, _applyContextPatch, _applyMembership, _initState } =
    useGroupStore.getState()
  const cleanupRef = useRef<Array<() => void>>([])

  useEffect(() => {
    // Hydrate from main process (source of truth so new windows get existing state)
    window.dashboardApi?.getAllGroups().then(({ defs, contexts, panelGroups }) => {
      _initState(defs, contexts, panelGroups)
    })

    const offContext = window.dashboardApi?.onGroupUpdate(({ groupId, context }) => {
      _applyContextPatch(groupId, context as Record<string, unknown>)
    })

    const offDef = window.dashboardApi?.onGroupDefUpdate((def) => {
      _applyGroupDef(def)
    })

    const offDefDelete = window.dashboardApi?.onGroupDefDelete((groupId) => {
      _removeGroupDef(groupId)
    })

    const offMembership = window.dashboardApi?.onMembershipUpdate(({ panelId, groupId }) => {
      _applyMembership(panelId, groupId)
    })

    cleanupRef.current = [offContext, offDef, offDefDelete, offMembership].filter(Boolean) as Array<() => void>
    return () => cleanupRef.current.forEach((fn) => fn())
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return <GroupStoreContext.Provider value={true}>{children}</GroupStoreContext.Provider>
}
