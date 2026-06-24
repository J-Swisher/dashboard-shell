/**
 * Right-click tab context menu: assign/create group, pop out, close.
 *
 * Rendered into a portal on document.body so it is never clipped by DockView's
 * `overflow:hidden` tab strip or any transformed ancestor (the reason a menu
 * placed inside the tab header was invisible). Position is clamped to the
 * viewport, and the Group flyout flips left when there's no room on the right.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { IDockviewPanel } from 'dockview'
import { useGroupStore, GROUP_COLORS } from '../groups'

interface TabContextMenuProps {
  position: { x: number; y: number }
  panelApi: IDockviewPanel['api']
  onClose: () => void
}

export function TabContextMenu({ position, panelApi, onClose }: TabContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState(position)
  const [flip, setFlip] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newColor, setNewColor] = useState(GROUP_COLORS[5])

  const groupDefs = useGroupStore((s) => s.groupDefs)
  const panelGroups = useGroupStore((s) => s.panelGroups)
  const assignPanel = useGroupStore((s) => s.assignPanel)
  const createGroup = useGroupStore((s) => s.createGroup)

  const groups = Object.values(groupDefs)
  const currentGroupId = panelGroups[panelApi.id]

  // Keep the menu (and its flyout) on screen.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const { width, height } = el.getBoundingClientRect()
    const margin = 8
    const submenuW = 212
    let x = position.x
    let y = position.y
    if (x + width + margin > window.innerWidth) x = window.innerWidth - width - margin
    if (y + height + margin > window.innerHeight) y = window.innerHeight - height - margin
    setPos({ x: Math.max(margin, x), y: Math.max(margin, y) })
    setFlip(x + width + submenuW + margin > window.innerWidth)
  }, [position])

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    window.addEventListener('mousedown', handleClick)
    return () => window.removeEventListener('mousedown', handleClick)
  }, [onClose])

  function popOut() {
    onClose()
    const params = panelApi.getParameters<{ tabId: string; componentState?: Record<string, unknown> }>()
    const tabId = params?.tabId ?? panelApi.id.split('__')[0]
    const groupId = panelGroups[panelApi.id]
    window.dashboardApi
      ?.openPopout({
        tabId,
        tabTitle: panelApi.title ?? '',
        x: position.x,
        y: position.y,
        componentState: JSON.stringify(params?.componentState ?? {}),
        groupId
      })
      .then(() => panelApi.close())
  }

  function assign(groupId: string) {
    assignPanel(panelApi.id, groupId)
    onClose()
  }

  function unassign() {
    assignPanel(panelApi.id, null)
    onClose()
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!newName.trim()) return
    const group = await createGroup(newName.trim(), newColor)
    assignPanel(panelApi.id, group.id)
    onClose()
  }

  function openGroupsPanel() {
    window.dispatchEvent(new CustomEvent('open-nav-panel', { detail: 'groups' }))
    onClose()
  }

  return createPortal(
    <div
      ref={ref}
      className={`shell-context-menu${flip ? ' shell-context-menu--flip' : ''}`}
      style={{ left: pos.x, top: pos.y }}
    >
      {/* Group — hover to reveal flyout submenu */}
      <div className="shell-context-menu__item shell-context-menu__item--submenu">
        <span>Group</span>
        <span className="shell-context-menu__arrow">›</span>

        <div className="shell-context-submenu">
          {groups.map((g) => (
            <button
              key={g.id}
              className={`shell-context-menu__item shell-context-menu__group-item${currentGroupId === g.id ? ' shell-context-menu__group-item--active' : ''}`}
              onClick={() => assign(g.id)}
            >
              <span className="shell-group-dot" style={{ background: g.color }} />
              {g.name}
              {currentGroupId === g.id && <span className="shell-context-menu__check">✓</span>}
            </button>
          ))}

          {currentGroupId && (
            <button className="shell-context-menu__item shell-context-menu__group-item" onClick={unassign}>
              <span className="shell-group-dot shell-group-dot--off" />
              Remove from group
            </button>
          )}

          {(groups.length > 0 || currentGroupId) && <div className="shell-context-menu__divider" />}

          {!creating ? (
            <button
              className="shell-context-menu__item"
              onClick={(e) => {
                e.stopPropagation()
                setNewName(`Group ${groups.length + 1}`)
                setCreating(true)
              }}
            >
              + New group
            </button>
          ) : (
            <form
              className="shell-context-menu__create-form"
              onSubmit={handleCreate}
              onClick={(e) => e.stopPropagation()}
            >
              <input
                className="shell-context-menu__input"
                placeholder="Group name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                autoFocus
              />
              <div className="shell-context-menu__colors">
                {GROUP_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`shell-color-swatch${newColor === c ? ' shell-color-swatch--selected' : ''}`}
                    style={{ background: c }}
                    onClick={() => setNewColor(c)}
                  />
                ))}
              </div>
              <button type="submit" className="shell-context-menu__create-btn">Create</button>
            </form>
          )}

          <div className="shell-context-menu__divider" />
          <button className="shell-context-menu__item shell-context-menu__item--muted" onClick={openGroupsPanel}>
            Open Groups panel ↗
          </button>
        </div>
      </div>

      <div className="shell-context-menu__divider" />
      <button className="shell-context-menu__item" onClick={popOut}>Open in New Window</button>
      <div className="shell-context-menu__divider" />
      <button className="shell-context-menu__item" onClick={() => { onClose(); panelApi.close() }}>
        Close Tab
      </button>
    </div>,
    document.body
  )
}
