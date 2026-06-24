/**
 * DevToasts — renders the non-blocking warnings raised by devWarn() in dev
 * builds. Mounted once at the app root. In production no events fire, so this
 * renders nothing.
 */
import { useEffect, useState } from 'react'
import { DEV_WARNING_EVENT, type DevWarning } from './devWarn'

interface Toast extends DevWarning {
  key: number
}

const TOAST_TTL_MS = 6000

export function DevToasts() {
  const [toasts, setToasts] = useState<Toast[]>([])

  useEffect(() => {
    if (!import.meta.env.DEV) return
    let counter = 0
    function onWarn(e: Event) {
      const detail = (e as CustomEvent<DevWarning>).detail
      const key = ++counter
      setToasts((prev) => [...prev, { ...detail, key }])
      setTimeout(() => setToasts((prev) => prev.filter((t) => t.key !== key)), TOAST_TTL_MS)
    }
    window.addEventListener(DEV_WARNING_EVENT, onWarn)
    return () => window.removeEventListener(DEV_WARNING_EVENT, onWarn)
  }, [])

  if (toasts.length === 0) return null

  return (
    <div className="dev-toast-stack">
      {toasts.map((t) => (
        <div key={t.key} className="dev-toast">
          <span className="dev-toast__label">{t.label}</span>
          {t.message}
        </div>
      ))}
    </div>
  )
}
