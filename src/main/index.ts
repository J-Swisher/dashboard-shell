import { app, BrowserWindow, ipcMain } from 'electron'
import { spawn } from 'child_process'
import { join } from 'path'

// Active child processes keyed by caller-provided id. Each window owns its
// own processes — the sender WebContents id is encoded in the map key.
const streams = new Map<string, ReturnType<typeof spawn>>()

const windows = new Map<number, BrowserWindow>()

// Group state — main process is the source of truth so new windows can hydrate
const groupDefs = new Map<string, { id: string; name: string; color: string }>()
const groupContexts = new Map<string, Record<string, unknown>>()
const panelGroups = new Map<string, string>() // panelId → groupId (authoritative, synced to all windows)

function resolveUrl(win: BrowserWindow, params?: Record<string, string>): void {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl) {
    const url = params ? `${devUrl}?${new URLSearchParams(params)}` : devUrl
    win.loadURL(url)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'), params ? { query: params } : undefined)
  }
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 800,
    minHeight: 500,
    frame: false,
    show: false,
    backgroundColor: '#1b1b1b',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  windows.set(win.id, win)

  // Capture the webContents id now — after 'closed' the window is destroyed and
  // accessing win.webContents throws "Object has been destroyed".
  const wcId = win.webContents.id

  win.once('ready-to-show', () => win.show())
  win.on('closed', () => {
    windows.delete(win.id)
    // Kill any streams owned by this window
    const prefix = `${wcId}:`
    for (const [key, child] of streams) {
      if (key.startsWith(prefix)) { child.kill(); streams.delete(key) }
    }
  })

  resolveUrl(win)
  return win
}

function createPopoutWindow(
  options: { tabId: string; tabTitle: string; x: number; y: number; componentState: string; groupId?: string },
  requestingWin?: BrowserWindow
): number {
  const win = new BrowserWindow({
    width: 900,
    height: 650,
    x: options.x - 450,
    y: options.y - 20,
    minWidth: 400,
    minHeight: 300,
    frame: false,
    show: false,
    backgroundColor: '#1b1b1b',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  windows.set(win.id, win)

  // Capture before 'closed' destroys the window (see createMainWindow).
  const wcId = win.webContents.id

  win.once('ready-to-show', () => {
    // Pull main window up first so it doesn't get buried when the new window
    // appears. Then place popout at a higher always-on-top level so it lands
    // in front. Release both after a tick — result: popout > main > other apps.
    requestingWin?.setAlwaysOnTop(true)
    win.show()
    win.setAlwaysOnTop(true, 'pop-up-menu')
    setTimeout(() => {
      requestingWin?.setAlwaysOnTop(false)
      if (!win.isDestroyed()) win.setAlwaysOnTop(false)
    }, 300)
  })
  win.on('closed', () => {
    windows.delete(win.id)
    const prefix = `${wcId}:`
    for (const [key, child] of streams) {
      if (key.startsWith(prefix)) { child.kill(); streams.delete(key) }
    }
  })

  const urlParams: Record<string, string> = {
    mode: 'popout',
    tabId: options.tabId,
    tabTitle: options.tabTitle,
    componentState: options.componentState
  }
  if (options.groupId) urlParams['groupId'] = options.groupId

  resolveUrl(win, urlParams)

  return win.id
}

// Window chrome controls
ipcMain.handle('window:minimize', (e) => BrowserWindow.fromWebContents(e.sender)?.minimize())
ipcMain.handle('window:maximize', (e) => {
  const win = BrowserWindow.fromWebContents(e.sender)
  win?.isMaximized() ? win.unmaximize() : win?.maximize()
})
ipcMain.handle('window:close', (e) => BrowserWindow.fromWebContents(e.sender)?.close())
ipcMain.handle('window:is-maximized', (e) =>
  BrowserWindow.fromWebContents(e.sender)?.isMaximized() ?? false
)

// Pop-out window
ipcMain.handle('popout:open', (e, options) => {
  const requestingWin = BrowserWindow.fromWebContents(e.sender) ?? undefined
  return createPopoutWindow(options, requestingWin)
})

// Group definitions — create and broadcast to all windows
ipcMain.handle('group:create', (_e, { name, color }: { name: string; color: string }) => {
  const id = `g-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const def = { id, name, color }
  groupDefs.set(id, def)
  windows.forEach((win) => win.webContents.send('group:def-update', def))
  return def
})

// Update a group definition (rename / recolor) and broadcast to all windows
ipcMain.handle('group:update-def', (_e, def: { id: string; name: string; color: string }) => {
  if (!groupDefs.has(def.id)) return null
  groupDefs.set(def.id, def)
  windows.forEach((win) => win.webContents.send('group:def-update', def))
  return def
})

// Delete a group — unassign all its panels and broadcast deletion
ipcMain.handle('group:delete', (_e, groupId: string) => {
  groupDefs.delete(groupId)
  groupContexts.delete(groupId)
  for (const [panelId, gid] of panelGroups) {
    if (gid === groupId) panelGroups.delete(panelId)
  }
  windows.forEach((win) => win.webContents.send('group:def-delete', groupId))
})

// Return full group state so new windows can hydrate
ipcMain.handle('group:getAll', () => ({
  defs: Array.from(groupDefs.values()),
  contexts: Object.fromEntries(
    Array.from(groupContexts.entries()).map(([k, v]) => [k, v])
  ),
  panelGroups: Object.fromEntries(panelGroups)
}))

// Panel-to-group membership — authoritative in main, broadcast to every window
ipcMain.on('group:assign', (_e, { panelId, groupId }: { panelId: string; groupId: string | null }) => {
  if (groupId === null) {
    if (!panelGroups.has(panelId)) return
    panelGroups.delete(panelId)
  } else {
    if (panelGroups.get(panelId) === groupId) return
    panelGroups.set(panelId, groupId)
  }
  windows.forEach((win) => win.webContents.send('group:membership-update', { panelId, groupId }))
})

// Theme broadcast — relay to all other windows so they stay in sync
ipcMain.on('theme:broadcast', (e, theme: string) => {
  windows.forEach((win) => {
    if (win.webContents.id !== e.sender.id) {
      win.webContents.send('theme:change', theme)
    }
  })
})

// Group context broadcast — persist in main, relay to all other windows
ipcMain.on('group:broadcast', (e, { groupId, context }) => {
  const existing = groupContexts.get(groupId) ?? {}
  groupContexts.set(groupId, { ...existing, ...context })
  windows.forEach((win) => {
    if (win.webContents.id !== e.sender.id) {
      win.webContents.send('group:update', { groupId, context })
    }
  })
})

// Cross-window tab drag: find which window (if any) is at a screen position
ipcMain.handle('window:findAt', (e, { x, y }: { x: number; y: number }) => {
  const senderWin = BrowserWindow.fromWebContents(e.sender)
  for (const [id, win] of windows) {
    if (win === senderWin || win.isDestroyed()) continue
    const b = win.getBounds()
    if (x >= b.x && x < b.x + b.width && y >= b.y && y < b.y + b.height) {
      return id
    }
  }
  return null
})

// Cross-window tab drag: forward a tab payload to a specific window
ipcMain.handle('tab:forward', (_e, { targetWindowId, tab }: { targetWindowId: number; tab: unknown }) => {
  const target = windows.get(targetWindowId)
  if (!target || target.isDestroyed()) return false
  target.webContents.send('tab:receive', tab)
  return true
})

// Child-process streams — spawn a command, pipe stdout/stderr back to renderer
ipcMain.handle('stream:spawn', (e, { id, cmd, args }: { id: string; cmd: string; args: string[] }) => {
  const key = `${e.sender.id}:${id}`
  const existing = streams.get(key)
  if (existing) { existing.kill(); streams.delete(key) }

  const child = spawn(cmd, args ?? [], { shell: true })
  streams.set(key, child)

  const sender = e.sender
  child.stdout?.on('data', (chunk: Buffer) => {
    if (!sender.isDestroyed()) sender.send('stream:data', { id, data: chunk.toString() })
  })
  child.stderr?.on('data', (chunk: Buffer) => {
    if (!sender.isDestroyed()) sender.send('stream:error', { id, data: chunk.toString() })
  })
  child.on('close', (code) => {
    streams.delete(key)
    if (!sender.isDestroyed()) sender.send('stream:close', { id, code })
  })

  return { pid: child.pid }
})

ipcMain.handle('stream:kill', (e, { id }: { id: string }) => {
  const key = `${e.sender.id}:${id}`
  const child = streams.get(key)
  if (!child) return false
  child.kill()
  streams.delete(key)
  return true
})

app.whenReady().then(() => {
  createMainWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
