/**
 * Dev-mode warnings — surfaced both to the console and, in dev builds, as a
 * small non-blocking toast (see DevToasts). No-op effect on the UI in
 * production; the console.warn always fires.
 *
 * Standalone (imports nothing from the framework) so any module can call it
 * without risking an import cycle.
 */

export interface DevWarning {
  label: string
  message: string
}

export const DEV_WARNING_EVENT = 'dashboard:dev-warning'

/** Log a framework misuse warning. In dev, also raises a toast. */
export function devWarn(label: string, message: string): void {
  console.warn(`[dashboard] ${label}: ${message}`)
  if (import.meta.env.DEV && typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<DevWarning>(DEV_WARNING_EVENT, { detail: { label, message } })
    )
  }
}
