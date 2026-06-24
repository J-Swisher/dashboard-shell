/**
 * WindowControls — minimize / maximize / close. Drives the frameless window
 * through window.dashboardApi.
 */
import { useEffect, useState } from 'react'

const noDrag = { WebkitAppRegion: 'no-drag' } as React.CSSProperties

export function WindowControls() {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    window.dashboardApi?.isMaximized().then(setMaximized)
    const onResize = () => window.dashboardApi?.isMaximized().then(setMaximized)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  async function handleMaximize() {
    await window.dashboardApi?.maximize()
    setMaximized((await window.dashboardApi?.isMaximized()) ?? false)
  }

  return (
    <div className="wc" style={noDrag}>
      <button className="wc__btn" style={noDrag} onClick={() => window.dashboardApi?.minimize()} aria-label="Minimize">
        <svg width="10" height="1" viewBox="0 0 10 1" fill="currentColor"><rect width="10" height="1" /></svg>
      </button>
      <button className="wc__btn" style={noDrag} onClick={handleMaximize} aria-label={maximized ? 'Restore' : 'Maximize'}>
        {maximized ? (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1"><path d="M3 0h7v7M0 3h7v7H0V3z" /></svg>
        ) : (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1"><rect x=".5" y=".5" width="9" height="9" /></svg>
        )}
      </button>
      <button className="wc__btn wc__btn--close" style={noDrag} onClick={() => window.dashboardApi?.close()} aria-label="Close">
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.1"><path d="M1 1l8 8M9 1L1 9" /></svg>
      </button>
    </div>
  )
}
