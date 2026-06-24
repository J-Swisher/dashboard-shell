/**
 * MenuBar — the File / Edit / View / Help strip. Config-driven: pass `menus`
 * from App.tsx. Top-level buttons open a dropdown; once one is open, hovering
 * another switches to it (native menu-bar behavior). Accelerators declared on
 * items are registered globally.
 *
 * Ships present-but-blank: App.tsx provides the four menus with empty `items`;
 * developers fill them in.
 */
import { useEffect, useRef, useState } from 'react'
import type { MenuDef } from './types'
import { MenuDropdown, useMenuBarState } from './Menu'
import { useMenuAccelerators } from './accelerators'

export function MenuBar({ menus }: { menus: MenuDef[] }) {
  const { openId, setOpenId } = useMenuBarState()
  const barRef = useRef<HTMLDivElement>(null)
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 })

  useMenuAccelerators(menus)

  // Position the dropdown under the open button.
  useEffect(() => {
    if (!openId) return
    const btn = btnRefs.current[openId]
    if (btn) {
      const r = btn.getBoundingClientRect()
      setPos({ x: r.left, y: r.bottom + 2 })
    }
  }, [openId])

  // Click outside the bar + dropdown closes the menu.
  useEffect(() => {
    if (!openId) return
    function onDown(e: MouseEvent) {
      const target = e.target as Node
      if (barRef.current?.contains(target)) return
      // Dropdowns are portalled; ignore clicks inside any .shell-menu.
      if ((target as HTMLElement).closest?.('.shell-menu')) return
      setOpenId(null)
    }
    window.addEventListener('mousedown', onDown)
    return () => window.removeEventListener('mousedown', onDown)
  }, [openId, setOpenId])

  if (menus.length === 0) return null

  const openMenu = menus.find((m) => m.id === openId)

  return (
    <div className="shell-menubar" ref={barRef}>
      {menus.map((menu) => (
        <button
          key={menu.id}
          ref={(el) => { btnRefs.current[menu.id] = el }}
          className={`shell-menubar__button${openId === menu.id ? ' shell-menubar__button--open' : ''}`}
          onClick={() => setOpenId(openId === menu.id ? null : menu.id)}
          onMouseEnter={() => { if (openId) setOpenId(menu.id) }}
        >
          {menu.label}
        </button>
      ))}
      {openMenu && (
        <MenuDropdown items={openMenu.items} position={pos} onClose={() => setOpenId(null)} />
      )}
    </div>
  )
}
