/**
 * Menu bar types. Menus are config-driven (passed from App.tsx), consistent
 * with the PanelDef pattern. Ship the four top-level menus present-but-empty;
 * developers add items.
 */
import type { ReactNode } from 'react'

export interface MenuItemDef {
  /** Stable id (unique within its menu). */
  id: string
  /** Display label. Omit when `separator` is true. */
  label?: ReactNode
  /** Keyboard accelerator, e.g. 'Ctrl+S', 'Ctrl+Shift+P'. Registered globally. */
  accelerator?: string
  /** Enabled state. A function is evaluated each time the menu opens. */
  enabled?: boolean | (() => boolean)
  /** Invoked on click / accelerator. */
  action?: () => void
  /** Nested submenu items. */
  items?: MenuItemDef[]
  /** Render a divider instead of a clickable row. */
  separator?: boolean
}

export interface MenuDef {
  /** Stable id, e.g. 'file'. */
  id: string
  /** Top-level label, e.g. 'File'. */
  label: string
  /** Items in this menu. Empty array = a present-but-blank menu. */
  items: MenuItemDef[]
}
