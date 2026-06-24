/**
 * Data source registry — register a REST/polling/subscribe data source at
 * module load, then consume it anywhere with useDataSource. Mirrors the
 * registerTab / openTab pattern so the mental model stays consistent.
 */
import { devWarn } from '../dev/devWarn'

export interface DataSourceDef<T = unknown> {
  /** Called to fetch data. Combined with `interval` for polling. */
  fetch?: () => Promise<T>
  /** Subscribe to a push source (WebSocket, EventEmitter, etc.). Return unsubscribe. */
  subscribe?: (cb: (data: T) => void) => () => void
  /** Polling interval in ms. Only applies when `fetch` is set. */
  interval?: number
}

const sourceRegistry = new Map<string, DataSourceDef<unknown>>()

/**
 * Register a data source. Call at module level (mirrors registerTab):
 *
 *   registerDataSource('prices', {
 *     fetch: () => fetch('/api/prices').then(r => r.json()),
 *     interval: 5000,
 *   })
 *
 * Then consume it in any component: `const { data, loading } = useDataSource('prices')`
 */
export function registerDataSource<T>(id: string, def: DataSourceDef<T>): void {
  if (sourceRegistry.has(id)) {
    devWarn('data source', `"${id}" is already registered — overwriting.`)
  }
  sourceRegistry.set(id, def as DataSourceDef<unknown>)
}

/** Look up a registered data source (used by useDataSource). */
export function getDataSource<T = unknown>(id: string): DataSourceDef<T> | undefined {
  return sourceRegistry.get(id) as DataSourceDef<T> | undefined
}

/** Every registered data source id (used by the dev registry inspector). */
export function getAllDataSourceIds(): string[] {
  return Array.from(sourceRegistry.keys())
}
