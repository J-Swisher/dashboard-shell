/**
 * Menu accelerators — one global keydown listener that fires the action of any
 * menu item declaring an `accelerator`. This is the single source of truth for
 * developer-defined menu shortcuts (the workspace's built-in Ctrl+W/Ctrl+T are
 * separate framework shortcuts).
 *
 * Accelerator grammar: '+'-separated modifiers + key, case-insensitive.
 * Modifiers: Ctrl/Control, Cmd/Meta/Super, Alt/Option, Shift. CmdOrCtrl maps to
 * Meta on macOS and Ctrl elsewhere. Example: 'CmdOrCtrl+Shift+P'.
 */
import { useEffect } from 'react'
import type { MenuDef, MenuItemDef } from './types'

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

interface ParsedAccelerator {
  key: string
  ctrl: boolean
  meta: boolean
  alt: boolean
  shift: boolean
}

function parseAccelerator(accel: string): ParsedAccelerator {
  const parts = accel.split('+').map((p) => p.trim().toLowerCase())
  const result: ParsedAccelerator = { key: '', ctrl: false, meta: false, alt: false, shift: false }
  for (const part of parts) {
    switch (part) {
      case 'ctrl':
      case 'control':
        result.ctrl = true; break
      case 'cmd':
      case 'meta':
      case 'super':
        result.meta = true; break
      case 'cmdorctrl':
      case 'commandorcontrol':
        if (IS_MAC) result.meta = true; else result.ctrl = true; break
      case 'alt':
      case 'option':
        result.alt = true; break
      case 'shift':
        result.shift = true; break
      default:
        result.key = part
    }
  }
  return result
}

function matches(e: KeyboardEvent, a: ParsedAccelerator): boolean {
  return (
    e.key.toLowerCase() === a.key &&
    e.ctrlKey === a.ctrl &&
    e.metaKey === a.meta &&
    e.altKey === a.alt &&
    e.shiftKey === a.shift
  )
}

function isEnabled(item: MenuItemDef): boolean {
  if (typeof item.enabled === 'function') return item.enabled()
  return item.enabled !== false
}

function collect(items: MenuItemDef[], out: MenuItemDef[]): void {
  for (const item of items) {
    if (item.accelerator && item.action) out.push(item)
    if (item.items) collect(item.items, out)
  }
}

/** Register global accelerators for every item in `menus` that declares one. */
export function useMenuAccelerators(menus: MenuDef[]): void {
  useEffect(() => {
    const items: MenuItemDef[] = []
    for (const menu of menus) collect(menu.items, items)
    if (items.length === 0) return

    const bindings = items.map((item) => ({
      parsed: parseAccelerator(item.accelerator!),
      item
    }))

    function onKeyDown(e: KeyboardEvent) {
      for (const { parsed, item } of bindings) {
        if (matches(e, parsed)) {
          if (!isEnabled(item)) return
          e.preventDefault()
          item.action?.()
          return
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menus])
}
