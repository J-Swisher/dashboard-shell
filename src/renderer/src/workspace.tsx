/**
 * Workspace — the DockView tab area and everything that drives it.
 *
 * One file owns the whole workspace concern:
 *   • tab registry        — registerTab / getAllTabs (the component catalog)
 *   • workspace API        — openTab / focusPanel (open tabs from anywhere)
 *   • UniversalTab         — resolves a registered component for a panel
 *   • CustomTabHeader      — the tab strip item (group dot + close button + right-click menu)
 *   • TabBarAddButton      — the + button in each group's tab bar header
 *   • TabContextMenu       — right-click menu: assign/create group, pop out, close
 *   • drag-to-window       — drag a tab outside the window → existing window or new popout
 *   • shortcuts            — Ctrl/Cmd+W close, Ctrl/Cmd+T new tab
 *   • Workspace            — the DockviewReact host component
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
  type RefObject
} from 'react'
import { createPortal } from 'react-dom'
import {
  DockviewReact,
  type DockviewApi,
  type DockviewReadyEvent,
  type IDockviewHeaderActionsProps,
  type IDockviewPanel,
  type IDockviewPanelProps
} from 'dockview'
import { useGroupStore, GROUP_COLORS } from './groups'
import type { TabComponentProps, TabDefinition } from './types'

// ─── Tab registry ─────────────────────────────────────────────────────────────
//
// Global catalog of openable tabs, populated at module load via registerTab().
// Must be populated before the Workspace first renders.

const registry = new Map<string, TabDefinition>()

export function getTab(id: string): TabDefinition | undefined {
  return registry.get(id)
}

export function getAllTabs(): TabDefinition[] {
  return Array.from(registry.values())
}

/**
 * Register a React component as an openable workspace tab. Call at module level:
 *
 *   export default registerTab(MyChart, { id: 'my-chart', title: 'My Chart' })
 *
 * Then open it from anywhere: `openTab('my-chart', { groupId: 'g1' })`.
 * Every registered tab is groupable (shows a dot; right-click to assign a group).
 */
export function registerTab<P extends TabComponentProps = TabComponentProps>(
  component: ComponentType<P>,
  options: { id: string; title: string }
): ComponentType<P> {
  if (registry.has(options.id)) {
    console.warn(`[dashboard] Tab "${options.id}" is already registered — overwriting.`)
  }
  registry.set(options.id, {
    id: options.id,
    title: options.title,
    component: component as ComponentType<TabComponentProps>
  })
  return component
}

// ─── Workspace API ──────────────────────────────────────────────────────────────
//
// One DockviewApi per window; openTab/focusPanel reach it from side panels,
// shortcuts, etc.

let _workspaceApi: DockviewApi | null = null

export function setWorkspaceApi(api: DockviewApi | null): void {
  _workspaceApi = api
}

export function getWorkspaceApi(): DockviewApi | null {
  return _workspaceApi
}

export function openTab(
  tabId: string,
  opts?: { title?: string; groupId?: string; componentState?: Record<string, unknown> }
): void {
  const api = _workspaceApi
  if (!api) { console.warn('[dashboard] Workspace not ready'); return }
  const def = getTab(tabId)
  if (!def) { console.warn(`[dashboard] No tab registered: "${tabId}"`); return }

  const panelId = `${tabId}__${Date.now()}`
  api.addPanel({
    id: panelId,
    component: 'default',
    title: opts?.title ?? def.title,
    params: { tabId, groupId: opts?.groupId, componentState: opts?.componentState }
  })

  if (opts?.groupId) useGroupStore.getState().assignPanel(panelId, opts.groupId)
}

/** Bring an existing panel to the front (used by the Groups panel member list). */
export function focusPanel(panelId: string): void {
  _workspaceApi?.getPanel(panelId)?.api.setActive()
}

/** Clear the saved layout and reload — resets the workspace to its default tab state. */
export function resetLayout(): void {
  localStorage.removeItem('workspace-layout')
  window.location.reload()
}

// ─── Bootstrap ──────────────────────────────────────────────────────────────────

export interface InitialTab {
  tabId: string
  tabTitle: string
  componentState?: Record<string, unknown>
  groupId?: string
}

export interface DefaultTab {
  tabId: string
  title?: string
  groupId?: string
}

/**
 * Seeds the workspace on first ready: a single `initialTab` (pop-out windows)
 * takes precedence, otherwise each of `defaultTabs` is opened. Seeded group
 * membership is applied through the store so it stays authoritative.
 */
function bootstrapPanels(
  api: DockviewApi,
  { initialTab, defaultTabs }: { initialTab?: InitialTab; defaultTabs?: DefaultTab[] }
): void {
  if (initialTab) {
    const { tabId, tabTitle, componentState, groupId } = initialTab
    const def = getTab(tabId)
    const panelId = `${tabId}__popout`
    api.addPanel({
      id: panelId,
      component: 'default',
      title: tabTitle ?? def?.title ?? tabId,
      params: { tabId, componentState, groupId }
    })
    if (groupId) useGroupStore.getState().assignPanel(panelId, groupId)
    return
  }

  for (const dt of defaultTabs ?? []) {
    const def = getTab(dt.tabId)
    if (!def) { console.warn(`[dashboard] defaultTab "${dt.tabId}" not registered`); continue }
    const panelId = `${dt.tabId}__default`
    api.addPanel({
      id: panelId,
      component: 'default',
      title: dt.title ?? def.title,
      params: { tabId: dt.tabId, groupId: dt.groupId }
    })
    if (dt.groupId) useGroupStore.getState().assignPanel(panelId, dt.groupId)
  }
}

// ─── Drag a tab outside the window → existing window or pop-out ───────────────
//
// Panel ID captured at mousedown/dragstart, consumed by dragend. Shared module
// state because the source is marked from the tab header while the drag is
// resolved by the workspace-level hook.

let _draggingPanelId: string | null = null

/** Called from a tab header's onMouseDown so dragend knows which panel moved. */
function setDragSource(panelId: string): void {
  _draggingPanelId = panelId
}

function useDragToPopout(apiRef: RefObject<DockviewApi | null>): void {
  useEffect(() => {
    function onDragStart() {
      // The tab header's mousedown already set _draggingPanelId; only fall back
      // to activePanel if the drag didn't originate from a tab header.
      if (!_draggingPanelId) _draggingPanelId = apiRef.current?.activePanel?.id ?? null
    }

    async function onDragEnd(e: DragEvent) {
      const panelId = _draggingPanelId
      _draggingPanelId = null
      if (!panelId) return

      const outside =
        e.clientX < 0 || e.clientX > window.innerWidth ||
        e.clientY < 0 || e.clientY > window.innerHeight
      if (!outside) return

      const api = apiRef.current
      if (!api) return
      const panel = api.getPanel(panelId)
      if (!panel) return

      const params = panel.api.getParameters<{
        tabId: string
        componentState?: Record<string, unknown>
      }>()
      const tabId = params?.tabId ?? panelId.split('__')[0]
      const def = getTab(tabId)
      const groupId = useGroupStore.getState().panelGroups[panelId]

      // Check if the drag ended over another existing app window.
      const targetWindowId = await window.dashboardApi?.findWindowAt(e.screenX, e.screenY)

      if (targetWindowId != null) {
        // Forward to that window instead of opening a new popout.
        const forwarded = await window.dashboardApi?.forwardTab(targetWindowId, {
          tabId,
          tabTitle: panel.api.title ?? def?.title ?? tabId,
          componentState: params?.componentState ?? {},
          groupId
        })
        if (forwarded) panel.api.close()
      } else {
        // No existing window at the drop position — open a new popout.
        window.dashboardApi
          ?.openPopout({
            tabId,
            tabTitle: panel.api.title ?? def?.title ?? tabId,
            x: e.screenX,
            y: e.screenY,
            componentState: JSON.stringify(params?.componentState ?? {}),
            groupId
          })
          .then(() => panel.api.close())
      }
    }

    document.addEventListener('dragstart', onDragStart)
    document.addEventListener('dragend', onDragEnd)
    return () => {
      document.removeEventListener('dragstart', onDragStart)
      document.removeEventListener('dragend', onDragEnd)
    }
  }, [apiRef])
}

// ─── Receive a tab forwarded from another window ───────────────────────────────

function useTabReceive(apiRef: RefObject<DockviewApi | null>): void {
  useEffect(() => {
    const off = window.dashboardApi?.onTabReceive((tab) => {
      const api = apiRef.current
      if (!api) return
      const panelId = `${tab.tabId}__${Date.now()}`
      api.addPanel({
        id: panelId,
        component: 'default',
        title: tab.tabTitle,
        params: { tabId: tab.tabId, componentState: tab.componentState, groupId: tab.groupId }
      })
      if (tab.groupId) useGroupStore.getState().assignPanel(panelId, tab.groupId)
    })
    return () => off?.()
  }, [apiRef])
}

// ─── Keyboard shortcuts ───────────────────────────────────────────────────────

/** Ctrl/Cmd+W closes the active tab; Ctrl/Cmd+T opens a new Welcome tab. */
function useWorkspaceShortcuts(apiRef: RefObject<DockviewApi | null>): void {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey)) return
      if (e.key === 'w') {
        const active = apiRef.current?.activePanel
        if (active) { e.preventDefault(); active.api.close() }
      }
      if (e.key === 't') {
        e.preventDefault()
        openTab('welcome')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [apiRef])
}

// ─── Tab content renderer ─────────────────────────────────────────────────────

type UniversalTabParams = {
  tabId: string
  groupId?: string
  componentState?: Record<string, unknown>
}

/**
 * Resolves the registered component from `params.tabId` and feeds it the panel's
 * current group (from the store — the single source of truth for membership).
 */
function UniversalTab({ params, api }: IDockviewPanelProps<UniversalTabParams>) {
  const groupId = useGroupStore((s) => s.panelGroups[api.id])
  const def = getTab(params.tabId)
  if (!def) {
    return (
      <div className="shell-tab-error">
        Unknown tab: <code>{params.tabId}</code>
      </div>
    )
  }
  const Component = def.component
  return <Component tabId={params.tabId} groupId={groupId} componentState={params.componentState} />
}

// ─── Right-click tab context menu ─────────────────────────────────────────────

interface TabContextMenuProps {
  position: { x: number; y: number }
  panelApi: IDockviewPanel['api']
  onClose: () => void
}

/**
 * Rendered into a portal on document.body so it is never clipped by DockView's
 * `overflow:hidden` tab strip or any transformed ancestor (the reason a menu
 * placed inside the tab header was invisible). Position is clamped to the
 * viewport, and the Group flyout flips left when there's no room on the right.
 */
function TabContextMenu({ position, panelApi, onClose }: TabContextMenuProps) {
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

// ─── Custom tab header ─────────────────────────────────────────────────────────

/**
 * Tab strip item. Always shows a dot; it lights up in the group's color when the
 * panel is grouped. Right-click opens the group/window context menu. The × button
 * closes the tab without starting a drag.
 */
function CustomTabHeader(props: IDockviewPanelProps) {
  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null)
  const groupId = useGroupStore((s) => s.panelGroups[props.api.id])
  const group = useGroupStore((s) => (groupId ? s.groupDefs[groupId] : null))

  function onContextMenu(e: React.MouseEvent) {
    e.preventDefault()
    setMenuPos({ x: e.clientX, y: e.clientY })
  }

  return (
    <div
      className="shell-tab-header"
      onMouseDown={() => setDragSource(props.api.id)}
      onContextMenu={onContextMenu}
    >
      <span
        className={`shell-tab-dot${group ? ' shell-tab-dot--active' : ''}`}
        style={group ? ({ '--dot-color': group.color } as React.CSSProperties) : undefined}
      />
      <span className="shell-tab-header__title">{props.api.title}</span>
      <button
        className="shell-tab-close"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => { e.stopPropagation(); props.api.close() }}
        title="Close tab"
      >
        ×
      </button>
      {menuPos && (
        <TabContextMenu position={menuPos} panelApi={props.api} onClose={() => setMenuPos(null)} />
      )}
    </div>
  )
}

// ─── + button in each group's tab bar ─────────────────────────────────────────

function TabBarAddButton(_props: IDockviewHeaderActionsProps) {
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

// ─── DockView host ─────────────────────────────────────────────────────────────

/** Panel content component registered with DockviewReact. */
const components = { default: UniversalTab }

interface WorkspaceProps {
  initialTab?: InitialTab
  defaultTabs?: DefaultTab[]
}

const LAYOUT_STORAGE_KEY = 'workspace-layout'

export default function Workspace({ initialTab, defaultTabs }: WorkspaceProps) {
  const apiRef = useRef<DockviewApi | null>(null)
  const [panelCount, setPanelCount] = useState(0)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const onReady = useCallback(
    (event: DockviewReadyEvent) => {
      apiRef.current = event.api
      setWorkspaceApi(event.api)

      event.api.onDidAddPanel(() => setPanelCount(event.api.totalPanels))
      event.api.onDidRemovePanel((panel) => {
        setPanelCount(event.api.totalPanels)
        // Drop stale membership so the main process map doesn't leak closed panels.
        useGroupStore.getState().assignPanel(panel.id, null)
      })

      // Popout windows always use initialTab — no layout persistence needed.
      if (initialTab) {
        bootstrapPanels(event.api, { initialTab, defaultTabs })
        return
      }

      // Main window: try to restore the saved layout, fall back to defaultTabs.
      const saved = localStorage.getItem(LAYOUT_STORAGE_KEY)
      if (saved) {
        try {
          event.api.fromJSON(JSON.parse(saved))
        } catch {
          localStorage.removeItem(LAYOUT_STORAGE_KEY)
          bootstrapPanels(event.api, { defaultTabs })
        }
      } else {
        bootstrapPanels(event.api, { defaultTabs })
      }

      // Debounced save on every layout change.
      event.api.onDidLayoutChange(() => {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
        saveTimerRef.current = setTimeout(() => {
          try {
            localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(event.api.toJSON()))
          } catch { /* storage quota exceeded — silently skip */ }
        }, 500)
      })
    },
    [initialTab, defaultTabs]
  )

  useWorkspaceShortcuts(apiRef)
  useDragToPopout(apiRef)
  useTabReceive(apiRef)

  return (
    <div className="shell-workspace">
      {panelCount === 0 && <WorkspaceEmpty />}
      <DockviewReact
        className="shell-dockview"
        components={components}
        defaultTabComponent={CustomTabHeader}
        rightHeaderActionsComponent={TabBarAddButton}
        onReady={onReady}
      />
    </div>
  )
}

/**
 * Shown when no tabs are open. Replace or hide via CSS (.shell-workspace-empty).
 */
function WorkspaceEmpty(): ReactNode {
  return (
    <div className="shell-workspace-empty">
      <div className="shell-workspace-empty__watermark">DASHBOARD FRAMEWORK</div>
      <div className="shell-workspace-empty__hint">
        Register components with <code>registerTab()</code> and open tabs via the workspace API
      </div>
      <div className="shell-workspace-empty__sub">
        Fork this repo · Add your components · Build your dashboard
      </div>
    </div>
  )
}
