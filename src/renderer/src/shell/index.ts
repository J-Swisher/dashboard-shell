/**
 * Shell — the window chrome and layout frame. Everything around the workspace.
 * This barrel is the public surface App.tsx imports from.
 */
export { ThemeProvider, useTheme } from './providers/ThemeProvider'
export { WindowProvider, useWindow } from './providers/WindowProvider'

export { DashboardLayout } from './layout/DashboardLayout'
export type { PanelDef } from './layout/DashboardLayout'
export { WindowLayout } from './layout/WindowLayout'

export { Header } from './header/Header'
export { WindowControls } from './header/WindowControls'
export { MenuBar } from './header/menu/MenuBar'
export type { MenuDef, MenuItemDef } from './header/menu/types'

export { Footer } from './footer/Footer'

export { NavBar } from './nav/NavBar'
export { NavButton } from './nav/NavButton'
export { SidePanel } from './nav/SidePanel'
