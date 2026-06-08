/**
 * Groups — the cross-tab / cross-window reactive state layer.
 *
 * One file owns everything about groups:
 *   • GROUP_COLORS      — the swatch palette
 *   • useGroupStore     — Zustand store (group defs, shared context, membership)
 *   • GroupStoreProvider— hydrates from main and wires IPC sync
 *   • useGroup          — subscribe a component to one group's shared context
 *   • GroupProvider     — render-prop sugar around useGroup
 *
 * Membership and group definitions are authoritative in the main process and
 * broadcast to every window; this store mirrors them locally and optimistically.
 */
import {
  createContext,
  useEffect,
  useRef,
  type ReactNode
} from 'react'
import { create } from 'zustand'
import type { GroupContext, GroupDef } from './types'

// ─── Color palette ──────────────────────────────────────────────────────────

/** Shared palette for group color swatches (context menu + Groups panel). */
export const GROUP_COLORS: string[] = [
  '#ef4444', '#f97316', '#f59e0b', '#22c55e',
  '#14b8a6', '#38bdf8', '#6366f1', '#a855f7', '#ec4899'
]

// ─── Store ──────────────────────────────────────────────────────────────────

interface GroupState {
  groupDefs: Record<string, GroupDef>
  groupContexts: Record<string, Record<string, unknown>>
  panelGroups: Record<string, string> // panelId → groupId (local per window)

  createGroup: (name: string, color: string) => Promise<GroupDef>
  updateGroupDef: (def: GroupDef) => Promise<void>
  deleteGroup: (groupId: string) => Promise<void>
  assignPanel: (panelId: string, groupId: string | null) => void
  updateContext: (groupId: string, patch: Record<string, unknown>) => void

  _applyGroupDef: (def: GroupDef) => void
  _removeGroupDef: (groupId: string) => void
  _applyContextPatch: (groupId: string, patch: Record<string, unknown>) => void
  _applyMembership: (panelId: string, groupId: string | null) => void
  _initState: (
    defs: GroupDef[],
    contexts: Record<string, Record<string, unknown>>,
    panelGroups: Record<string, string>
  ) => void
}

export const useGroupStore = create<GroupState>((set, get) => ({
  groupDefs: {},
  groupContexts: {},
  panelGroups: {},

  createGroup: async (name, color) => {
    const def = await window.dashboardApi.createGroup(name, color)
    set((s) => ({ groupDefs: { ...s.groupDefs, [def.id]: def } }))
    return def
  },

  updateGroupDef: async (def) => {
    await window.dashboardApi.updateGroupDef(def)
    // The broadcast from main will trigger _applyGroupDef in all windows
    // including this one via onGroupDefUpdate. Optimistically update locally too.
    set((s) => ({ groupDefs: { ...s.groupDefs, [def.id]: def } }))
  },

  deleteGroup: async (groupId) => {
    // Optimistically remove locally so UI updates immediately.
    get()._removeGroupDef(groupId)
    await window.dashboardApi.deleteGroup(groupId)
    // Main broadcasts group:def-delete to all windows; _removeGroupDef handles the rest.
  },

  assignPanel: (panelId, groupId) => {
    // Optimistic local update, then let main broadcast the authoritative state.
    get()._applyMembership(panelId, groupId)
    window.dashboardApi?.assignPanel(panelId, groupId)
  },

  updateContext: (groupId, patch) => {
    set((s) => ({
      groupContexts: {
        ...s.groupContexts,
        [groupId]: { ...(s.groupContexts[groupId] ?? {}), ...patch }
      }
    }))
    window.dashboardApi?.broadcastGroup({ groupId, context: patch })
  },

  _applyGroupDef: (def) => {
    set((s) => ({ groupDefs: { ...s.groupDefs, [def.id]: def } }))
  },

  _removeGroupDef: (groupId) => {
    set((s) => {
      const nextDefs = { ...s.groupDefs }
      delete nextDefs[groupId]

      // Unassign all panels that belonged to this group.
      const nextPanelGroups = { ...s.panelGroups }
      for (const [panelId, gid] of Object.entries(nextPanelGroups)) {
        if (gid === groupId) delete nextPanelGroups[panelId]
      }

      return { groupDefs: nextDefs, panelGroups: nextPanelGroups }
    })
  },

  _applyContextPatch: (groupId, patch) => {
    set((s) => ({
      groupContexts: {
        ...s.groupContexts,
        [groupId]: { ...(s.groupContexts[groupId] ?? {}), ...patch }
      }
    }))
  },

  _applyMembership: (panelId, groupId) => {
    set((s) => {
      const next = { ...s.panelGroups }
      if (groupId === null) {
        delete next[panelId]
      } else {
        next[panelId] = groupId
      }
      return { panelGroups: next }
    })
  },

  _initState: (defs, contexts, panelGroups) => {
    const defMap: Record<string, GroupDef> = {}
    for (const d of defs) defMap[d.id] = d
    set({ groupDefs: defMap, groupContexts: contexts, panelGroups })
  }
}))

// ─── Provider ─────────────────────────────────────────────────────────────────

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

// ─── Hooks ────────────────────────────────────────────────────────────────────

/** Subscribe to a group's shared key-value context and emit changes into it. */
export function useGroup(groupId: string | undefined) {
  const context = useGroupStore((s) => (groupId ? (s.groupContexts[groupId] ?? {}) : {}))
  const updateContext = useGroupStore((s) => s.updateContext)

  function emit(patch: Record<string, unknown>) {
    if (!groupId) return
    updateContext(groupId, patch)
  }

  return { context, emit }
}

/**
 * Render-prop wrapper that subscribes a component to a named group context.
 *
 *   <GroupProvider groupId={groupId}>
 *     {(ctx, emit) => (
 *       <MyTable filter={ctx.ticker as string} onRowClick={(t) => emit({ ticker: t })} />
 *     )}
 *   </GroupProvider>
 *
 * Re-renders only when groupContexts[groupId] changes — isolated from other groups.
 */
export function GroupProvider({
  groupId,
  children
}: {
  groupId: string
  children: (ctx: GroupContext, emit: (patch: GroupContext) => void) => ReactNode
}) {
  const { context, emit } = useGroup(groupId)
  return <>{children(context, emit)}</>
}

