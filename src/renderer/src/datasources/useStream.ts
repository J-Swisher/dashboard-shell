/**
 * useStream — spawn a local child process and receive its stdout line-by-line.
 * The process is automatically killed on unmount. Requires Electron
 * (`window.dashboardApi.spawnStream`).
 *
 *   const { lines, running } = useStream('ping', 'ping', ['-c', '4', 'localhost'])
 *
 * `id` scopes the stream — use a stable unique string per component instance
 * (e.g. `` `log-${tabId}` ``). Two components using the same id share the same
 * underlying process.
 *
 * `args` is diffed by value on each render. Pass a stable array (useMemo or
 * module-level const) to avoid unnecessary restarts.
 */
import { useCallback, useEffect, useRef, useState } from 'react'

export interface StreamState {
  /** stdout lines accumulated since mount (capped at 500). */
  lines: string[]
  running: boolean
  error: string | null
  /** Kill the process early. */
  stop: () => void
}

const MAX_STREAM_LINES = 500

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
