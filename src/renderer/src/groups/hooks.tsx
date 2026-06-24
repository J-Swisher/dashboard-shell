/**
 * Group hooks — how a component participates in its group's shared live context.
 * One of the framework's four core features.
 */
import type { ReactNode } from 'react'
import { useGroupStore } from './store'
import type { GroupContext } from '../types'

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
