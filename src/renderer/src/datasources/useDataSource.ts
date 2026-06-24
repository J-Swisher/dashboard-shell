/**
 * useDataSource — consume a registered data source. Handles polling,
 * subscriptions, loading state, and errors. The hook manages its own lifecycle
 * — no cleanup needed in the component.
 *
 *   const { data, loading, error, refresh } = useDataSource<PriceList>('prices')
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { getDataSource } from './registry'
import { devWarn } from '../dev/devWarn'

export interface DataSourceState<T = unknown> {
  data: T | null
  loading: boolean
  error: Error | null
  /** Manually re-fetch (no-op for subscribe-only sources). */
  refresh: () => void
}

export function useDataSource<T = unknown>(id: string): DataSourceState<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const seqRef = useRef(0)

  const def = getDataSource<T>(id)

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
      devWarn('data source', `no data source registered: "${id}"`)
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
