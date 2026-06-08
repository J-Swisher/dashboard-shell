/**
 * Data Sources — the data layer for the dashboard framework.
 *
 * Two APIs live here:
 *
 *   registerDataSource / useDataSource — register a REST/polling/subscribe data
 *   source at module load, then consume it in any component with a single hook.
 *
 *   useStream — spawn a local child process and receive its stdout line by line.
 *   Requires Electron (`window.dashboardApi.spawnStream`).
 *
 * Both mirror the registerTab / openTab pattern so the mental model is consistent.
 */
import { useCallback, useEffect, useRef, useState } from 'react'

// ─── Data source registry ─────────────────────────────────────────────────────

export interface DataSourceDef<T = unknown> {
  /** Called to fetch data. Combined with `interval` for polling. */
  fetch?: () => Promise<T>
  /** Subscribe to a push source (WebSocket, EventEmitter, etc.). Return unsubscribe. */
  subscribe?: (cb: (data: T) => void) => () => void
  /** Polling interval in ms. Only applies when `fetch` is set. */
  interval?: number
}

export interface DataSourceState<T = unknown> {
  data: T | null
  loading: boolean
  error: Error | null
  /** Manually re-fetch (no-op for subscribe-only sources). */
  refresh: () => void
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
    console.warn(`[dashboard] DataSource "${id}" is already registered — overwriting.`)
  }
  sourceRegistry.set(id, def as DataSourceDef<unknown>)
}

// ─── useDataSource ────────────────────────────────────────────────────────────

/**
 * Consume a registered data source. Handles polling, subscriptions, loading
 * state, and errors. The hook manages its own lifecycle — no cleanup needed
 * in the component.
 *
 *   const { data, loading, error, refresh } = useDataSource<PriceList>('prices')
 */
export function useDataSource<T = unknown>(id: string): DataSourceState<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const seqRef = useRef(0)

  const def = sourceRegistry.get(id) as DataSourceDef<T> | undefined

  const doFetch = useCallback(async () => {
    if (!def?.fetch) return
    const seq = ++seqRef.current
    setLoading(true)
    setError(null)
    try {
      const result = await def.fetch()
      if (seq === seqRef.current) {
        setData(result)
        setLoading(false)
      }
    } catch (err) {
      if (seq === seqRef.current) {
        setError(err instanceof Error ? err : new Error(String(err)))
        setLoading(false)
      }
    }
  }, [def])

  useEffect(() => {
    if (!def) {
      console.warn(`[dashboard] No data source registered: "${id}"`)
      return
    }

    if (def.fetch) {
      doFetch()
      if (def.interval && def.interval > 0) {
        const timer = setInterval(doFetch, def.interval)
        return () => clearInterval(timer)
      }
      return
    }

    if (def.subscribe) {
      return def.subscribe((value) => setData(value))
    }
  }, [id, def, doFetch])

  return { data, loading, error, refresh: doFetch }
}

// ─── useStream ────────────────────────────────────────────────────────────────

export interface StreamState {
  /** stdout lines accumulated since mount (capped at 500). */
  lines: string[]
  running: boolean
  error: string | null
  /** Kill the process early. */
  stop: () => void
}

const MAX_STREAM_LINES = 500

/**
 * Spawn a local child process and receive its stdout line-by-line. The process
 * is automatically killed on unmount. Requires Electron.
 *
 *   const { lines, running } = useStream('ping', 'ping', ['-c', '4', 'localhost'])
 *
 * `id` scopes the stream — use a stable unique string per component instance
 * (e.g. `` `log-${tabId}` ``). Two components using the same id will share
 * the same underlying process.
 *
 * `args` is diffed by value on each render. Pass a stable array (useMemo or
 * module-level const) to avoid unnecessary restarts.
 */
export function useStream(id: string, cmd: string, args?: string[]): StreamState {
  const [lines, setLines] = useState<string[]>([])
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const stoppedRef = useRef(false)
  const argsKey = args?.join('\x00') ?? ''

  const stop = useCallback(() => {
    stoppedRef.current = true
    setRunning(false)
    window.dashboardApi?.killStream(id)
  }, [id])

  useEffect(() => {
    if (!window.dashboardApi?.spawnStream) return

    stoppedRef.current = false
    setLines([])
    setError(null)
    setRunning(false)

    window.dashboardApi.spawnStream(id, cmd, args ?? []).then(() => {
      if (!stoppedRef.current) setRunning(true)
    })

    const offData = window.dashboardApi.onStreamData(id, (chunk) => {
      const incoming = chunk.split('\n').filter(Boolean)
      setLines((prev) => [...prev, ...incoming].slice(-MAX_STREAM_LINES))
    })
    const offError = window.dashboardApi.onStreamError(id, (chunk) => {
      setError(chunk)
    })
    const offClose = window.dashboardApi.onStreamClose(id, () => {
      setRunning(false)
    })

    return () => {
      offData()
      offError()
      offClose()
      if (!stoppedRef.current) window.dashboardApi?.killStream(id)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, cmd, argsKey])

  return { lines, running, error, stop }
}
