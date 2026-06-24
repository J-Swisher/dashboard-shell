/**
 * SidePanel — resizable panel that slides out from the left (VSCode explorer
 * style). Open state is controlled externally (nav click / Ctrl+B). Width is
 * resizable in-session but NOT persisted — it resets to `defaultWidth` each
 * launch (the framework persists nothing).
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

export function SidePanel({
  open,
  children,
  defaultWidth = 240,
  minWidth = 140,
  maxWidth = 600
}: {
  open: boolean
  children?: ReactNode
  defaultWidth?: number
  minWidth?: number
  maxWidth?: number
}) {
  const [width, setWidth] = useState<number>(defaultWidth)

  const dragging = useRef(false)
  const startX = useRef(0)
  const startWidth = useRef(0)

  const onMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!dragging.current) return
      const next = Math.max(minWidth, Math.min(maxWidth, startWidth.current + (e.clientX - startX.current)))
      setWidth(next)
    },
    [minWidth, maxWidth]
  )

  const onMouseUp = useCallback(() => {
    if (!dragging.current) return
    dragging.current = false
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
  }, [])

  useEffect(() => {
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [onMouseMove, onMouseUp])

  function startDrag(e: React.MouseEvent) {
    dragging.current = true
    startX.current = e.clientX
    startWidth.current = width
    document.body.style.cursor = 'ew-resize'
    document.body.style.userSelect = 'none'
    e.preventDefault()
  }

  return (
    <div
      className="shell-sidepanel"
      style={{
        width: open ? width : 0,
        minWidth: open ? minWidth : 0,
        overflow: 'hidden',
        flexShrink: 0,
        position: 'relative',
        transition: dragging.current ? 'none' : 'width 150ms ease'
      }}
      aria-hidden={!open}
    >
      <div style={{ width, height: '100%', overflow: 'hidden' }}>{children}</div>
      {open && <div className="shell-sidepanel__resize-handle" onMouseDown={startDrag} title="Drag to resize" />}
    </div>
  )
}
