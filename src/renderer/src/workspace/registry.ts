/**
 * Tab registry — the component catalog. Populated at module load via
 * registerTab() and read when the Workspace opens panels. One of the
 * framework's four core features: authoring a component is one function call.
 */
import type { ComponentType } from 'react'
import type { TabComponentProps, TabDefinition } from '../types'
import { devWarn } from '../dev/devWarn'

const registry = new Map<string, TabDefinition>()

export function getTab(id: string): TabDefinition | undefined {
  return registry.get(id)
}

export function getAllTabs(): TabDefinition[] {
  return Array.from(registry.values())
}

/**
 * Register a React component as an openable workspace tab. Call at module level:
 *
 *   export default registerTab(MyChart, { id: 'my-chart', title: 'My Chart' })
 *
 * Then open it from anywhere: `openTab('my-chart', { groupId: 'g1' })`.
 * Every registered tab is groupable (shows a dot; right-click to assign a group).
 */
export function registerTab<P extends TabComponentProps = TabComponentProps>(
  component: ComponentType<P>,
  options: { id: string; title: string }
): ComponentType<P> {
  if (registry.has(options.id)) {
    devWarn('tab', `"${options.id}" is already registered — overwriting.`)
  }
  registry.set(options.id, {
    id: options.id,
    title: options.title,
    component: component as ComponentType<TabComponentProps>
  })
  return component
}
