/**
 * Menu dropdown — renders a MenuItemDef[] as a dropdown, with nested submenus,
 * separators, disabled rows, and accelerator hints. Portalled to <body> so it
 * is never clipped by the header (same lesson as the tab context menu).
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import type { MenuItemDef } from './types'

function isEnabled(item: MenuItemDef): boolean {
  if (typeof item.enabled === 'function') return item.enabled()
  return item.enabled !== false
}

interface MenuDropdownProps {
  items: MenuItemDef[]
  /** Viewport coordinates for the dropdown's top-left corner. */
  position: { x: number; y: number }
  onClose: () => void
}

export function MenuDropdown({ items, position, onClose }: MenuDropdownProps) {
  const [openSubId, setOpenSubId] = useState<string | null>(null)
  const [subPos, setSubPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const subItemsRef = useRef<MenuItemDef[]>([])

  const style: CSSProperties = { left: position.x, top: position.y }

  function activate(item: MenuItemDef) {
    if (!isEnabled(item)) return
    if (item.items && item.items.length > 0) return
    item.action?.()
    onClose()
  }

  function openSubmenu(item: MenuItemDef, e: React.MouseEvent<HTMLButtonElement>) {
    if (!item.items || item.items.length === 0) {
      setOpenSubId(null)
      return
    }
    const rect = e.currentTarget.getBoundingClientRect()
    subItemsRef.current = item.items
    setSubPos({ x: rect.right + 2, y: rect.top - 3 })
    setOpenSubId(item.id)
  }

  if (items.length === 0) {
    return createPortal(
      <div className="shell-menu" style={style}>
        <div className="shell-menu__empty">No items</div>
      </div>,
      document.body
    )
  }

  return createPortal(
    <>
      <div className="shell-menu" style={style}>
        {items.map((item) =>
          item.separator ? (
            <div key={item.id} className="shell-menu__separator" />
          ) : (
            <button
              key={item.id}
              className={`shell-menu__item${item.items?.length ? ' shell-menu__item--submenu' : ''}`}
              disabled={!isEnabled(item)}
              onMouseEnter={(e) => openSubmenu(item, e)}
              onClick={() => activate(item)}
            >
              <span className="shell-menu__label">{item.label}</span>
              {item.items?.length ? (
                <span className="shell-menu__arrow">›</span>
              ) : item.accelerator ? (
                <span className="shell-menu__accelerator">{item.accelerator}</span>
              ) : null}
            </button>
          )
        )}
      </div>
      {openSubId && (
        <MenuDropdown items={subItemsRef.current} position={subPos} onClose={onClose} />
      )}
    </>,
    document.body
  )
}

/** Tracks open/close + click-outside + Esc for a menu bar. */
export function useMenuBarState() {
  const [openId, setOpenId] = useState<string | null>(null)

  useEffect(() => {
    if (!openId) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpenId(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openId])

  return { openId, setOpenId }
}
