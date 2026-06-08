import { contextBridge, ipcRenderer } from 'electron'

export type GroupPayload = { groupId: string; context: Record<string, unknown> }

export type GroupDef = { id: string; name: string; color: string }

export type PopoutOptions = {
  tabId: string
  tabTitle: string
  x: number
  y: number
  componentState: string
  groupId?: string
}

export type TabReceivePayload = {
  tabId: string
  tabTitle: string
  componentState?: Record<string, unknown>
  groupId?: string
}

const api = {
  // Window chrome
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  close: () => ipcRenderer.invoke('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:is-maximized') as Promise<boolean>,
  onMaximizeChange: (cb: (maximized: boolean) => void) => {
    const resize = () => {
      ipcRenderer.invoke('window:is-maximized').then(cb)
    }
    ipcRenderer.on('window:maximize-change', resize)
    return () => ipcRenderer.removeListener('window:maximize-change', resize)
  },

  // Pop-out windows
  openPopout: (options: PopoutOptions) =>
    ipcRenderer.invoke('popout:open', options) as Promise<number>,

  // Group context sync
  broadcastGroup: (payload: GroupPayload) => ipcRenderer.send('group:broadcast', payload),
  onGroupUpdate: (cb: (payload: GroupPayload) => void) => {
    const handler = (_: Electron.IpcRendererEvent, payload: GroupPayload) => cb(payload)
    ipcRenderer.on('group:update', handler)
    return () => ipcRenderer.removeListener('group:update', handler)
  },

  // Group definitions — create, hydrate, update, delete, and sync across windows
  createGroup: (name: string, color: string) =>
    ipcRenderer.invoke('group:create', { name, color }) as Promise<GroupDef>,
  updateGroupDef: (def: GroupDef) =>
    ipcRenderer.invoke('group:update-def', def) as Promise<GroupDef | null>,
  deleteGroup: (groupId: string) =>
    ipcRenderer.invoke('group:delete', groupId) as Promise<void>,
  getAllGroups: () =>
    ipcRenderer.invoke('group:getAll') as Promise<{
      defs: GroupDef[]
      contexts: Record<string, Record<string, unknown>>
      panelGroups: Record<string, string>
    }>,
  onGroupDefUpdate: (cb: (def: GroupDef) => void) => {
    const handler = (_: Electron.IpcRendererEvent, def: GroupDef) => cb(def)
    ipcRenderer.on('group:def-update', handler)
    return () => ipcRenderer.removeListener('group:def-update', handler)
  },
  onGroupDefDelete: (cb: (groupId: string) => void) => {
    const handler = (_: Electron.IpcRendererEvent, groupId: string) => cb(groupId)
    ipcRenderer.on('group:def-delete', handler)
    return () => ipcRenderer.removeListener('group:def-delete', handler)
  },

  // Panel-to-group membership — assign and sync across windows
  assignPanel: (panelId: string, groupId: string | null) =>
    ipcRenderer.send('group:assign', { panelId, groupId }),
  onMembershipUpdate: (cb: (payload: { panelId: string; groupId: string | null }) => void) => {
    const handler = (_: Electron.IpcRendererEvent, payload: { panelId: string; groupId: string | null }) =>
      cb(payload)
    ipcRenderer.on('group:membership-update', handler)
    return () => ipcRenderer.removeListener('group:membership-update', handler)
  },

  // Cross-window tab drag
  findWindowAt: (x: number, y: number) =>
    ipcRenderer.invoke('window:findAt', { x, y }) as Promise<number | null>,
  forwardTab: (targetWindowId: number, tab: TabReceivePayload) =>
    ipcRenderer.invoke('tab:forward', { targetWindowId, tab }) as Promise<boolean>,
  onTabReceive: (cb: (tab: TabReceivePayload) => void) => {
    const handler = (_: Electron.IpcRendererEvent, tab: TabReceivePayload) => cb(tab)
    ipcRenderer.on('tab:receive', handler)
    return () => ipcRenderer.removeListener('tab:receive', handler)
  },

  // Theme sync across windows
  broadcastTheme: (theme: string) => ipcRenderer.send('theme:broadcast', theme),
  onThemeChange: (cb: (theme: string) => void) => {
    const handler = (_: Electron.IpcRendererEvent, theme: string) => cb(theme)
    ipcRenderer.on('theme:change', handler)
    return () => ipcRenderer.removeListener('theme:change', handler)
  },

  // URL params (for popout mode detection)
  getUrlParams: () => {
    if (typeof window !== 'undefined') {
      return Object.fromEntries(new URLSearchParams(window.location.search))
    }
    return {}
  },

  // Child-process streams
  spawnStream: (id: string, cmd: string, args: string[]) =>
    ipcRenderer.invoke('stream:spawn', { id, cmd, args }),
  killStream: (id: string) =>
    ipcRenderer.invoke('stream:kill', { id }),
  onStreamData: (id: string, cb: (data: string) => void) => {
    const handler = (_: Electron.IpcRendererEvent, payload: { id: string; data: string }) => {
      if (payload.id === id) cb(payload.data)
    }
    ipcRenderer.on('stream:data', handler)
    return () => ipcRenderer.removeListener('stream:data', handler)
  },
  onStreamError: (id: string, cb: (data: string) => void) => {
    const handler = (_: Electron.IpcRendererEvent, payload: { id: string; data: string }) => {
      if (payload.id === id) cb(payload.data)
    }
    ipcRenderer.on('stream:error', handler)
    return () => ipcRenderer.removeListener('stream:error', handler)
  },
  onStreamClose: (id: string, cb: (code: number | null) => void) => {
    const handler = (_: Electron.IpcRendererEvent, payload: { id: string; code: number | null }) => {
      if (payload.id === id) cb(payload.code)
    }
    ipcRenderer.on('stream:close', handler)
    return () => ipcRenderer.removeListener('stream:close', handler)
  }
}

contextBridge.exposeInMainWorld('dashboardApi', api)
