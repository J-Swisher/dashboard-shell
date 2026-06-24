/**
 * TabBarAddButton — the + button in each group's tab bar header. Opens a menu
 * of every registered tab; clicking one opens it in the active group.
 */
import { useEffect, useRef, useState } from 'react'
import type { IDockviewHeaderActionsProps } from 'dockview'
import { getAllTabs } from './registry'
import { openTab } from './api'

export function TabBarAddButton(_props: IDockviewHeaderActionsProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const tabs = getAllTabs()

  useEffect(() => {
    if (!open) return
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', handleClick)
    return () => window.removeEventListener('mousedown', handleClick)
  }, [open])

  return (
    <div ref={ref} className="shell-tabbar-add">
      <button
        className="shell-tabbar-add__btn"
        onClick={() => setOpen((v) => !v)}
        title="New tab"
      >
        +
      </button>
      {open && (
        <div className="shell-tabbar-add__menu">
          {tabs.map((def) => (
            <button
              key={def.id}
              className="shell-tabbar-add__item"
              onClick={() => { openTab(def.id); setOpen(false) }}
            >
              {def.title}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
