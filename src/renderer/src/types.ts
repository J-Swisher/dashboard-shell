import type { ComponentType } from 'react'

export type WindowMode = 'main' | 'popout'

export type Theme = 'dark' | 'light'

export interface TabDefinition {
  id: string
  title: string
  component: ComponentType<TabComponentProps>
}

export interface TabComponentProps {
  tabId: string
  groupId?: string
  componentState?: Record<string, unknown>
}

export interface GroupContext {
  [key: string]: unknown
}

export interface GroupDef {
  id: string
  name: string
  color: string
}

export interface PopoutOptions {
  tabId: string
  tabTitle: string
  x: number
  y: number
  componentState: string
  groupId?: string
}

export interface TabReceivePayload {
  tabId: string
  tabTitle: string
  componentState?: Record<string, unknown>
  groupId?: string
}

export interface DashboardApi {
  minimize: () => Promise<void>
  maximize: () => Promise<void>
  close: () => Promise<void>
  isMaximized: () => Promise<boolean>
  onMaximizeChange: (cb: (maximized: boolean) => void) => () => void
  openPopout: (options: PopoutOptions) => Promise<number>
  broadcastGroup: (payload: { groupId: string; context: GroupContext }) => void
  onGroupUpdate: (cb: (payload: { groupId: string; context: GroupContext }) => void) => () => void
  createGroup: (name: string, color: string) => Promise<GroupDef>
  updateGroupDef: (def: GroupDef) => Promise<GroupDef | null>
  deleteGroup: (groupId: string) => Promise<void>
  getAllGroups: () => Promise<{
    defs: GroupDef[]
    contexts: Record<string, Record<string, unknown>>
    panelGroups: Record<string, string>
  }>
  onGroupDefUpdate: (cb: (def: GroupDef) => void) => () => void
  onGroupDefDelete: (cb: (groupId: string) => void) => () => void
  assignPanel: (panelId: string, groupId: string | null) => void
  onMembershipUpdate: (cb: (payload: { panelId: string; groupId: string | null }) => void) => () => void
  findWindowAt: (x: number, y: number) => Promise<number | null>
  forwardTab: (targetWindowId: number, tab: TabReceivePayload) => Promise<boolean>
  onTabReceive: (cb: (tab: TabReceivePayload) => void) => () => void
  broadcastTheme: (theme: string) => void
  onThemeChange: (cb: (theme: string) => void) => () => void
  getUrlParams: () => Record<string, string>
  // Child-process streams (Electron only)
  spawnStream: (id: string, cmd: string, args: string[]) => Promise<{ pid: number | undefined }>
  killStream: (id: string) => Promise<boolean>
  onStreamData: (id: string, cb: (data: string) => void) => () => void
  onStreamError: (id: string, cb: (data: string) => void) => () => void
  onStreamClose: (id: string, cb: (code: number | null) => void) => () => void
}

declare global {
  interface Window {
    dashboardApi: DashboardApi
  }
}
