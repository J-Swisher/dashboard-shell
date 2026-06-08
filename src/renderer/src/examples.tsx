/**
 * Examples — demo content that ships with the framework.
 *
 * This is the part a fork replaces. It holds the three side-panel examples
 * (Groups, Components, Settings) and two example tabs (Welcome, Group Context).
 * Importing this module registers the example tabs as a side effect.
 *
 * To strip the demo: delete this file, drop its imports from App.tsx, and
 * register your own tabs + panels instead.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useGroup, useGroupStore, GROUP_COLORS } from './groups'
import { registerTab, openTab, getAllTabs, getWorkspaceApi, focusPanel, resetLayout } from './workspace'
import { useTheme } from './shell'
import type { GroupDef, TabComponentProps } from './types'

// ═══ Side panels ════════════════════════════════════════════════════════════

/**
 * Lists every group and the tabs assigned to it (in this window). Create a group
 * here or right-click a tab. Membership is global; only locally-open panels can
 * be focused, so those are what we list per group.
 */
export function GroupsPanel() {
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newColor, setNewColor] = useState(GROUP_COLORS[5])
  const [editingGroup, setEditingGroup] = useState<GroupDef | null>(null)
  const [menuGroupId, setMenuGroupId] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const groupDefs = useGroupStore((s) => s.groupDefs)
  const panelGroups = useGroupStore((s) => s.panelGroups)
  const createGroup = useGroupStore((s) => s.createGroup)
  const updateGroupDef = useGroupStore((s) => s.updateGroupDef)
  const deleteGroup = useGroupStore((s) => s.deleteGroup)
  const assignPanel = useGroupStore((s) => s.assignPanel)

  const groups = Object.values(groupDefs)

  const membersByGroup: Record<string, { id: string; title: string }[]> = {}
  for (const panel of getWorkspaceApi()?.panels ?? []) {
    const gid = panelGroups[panel.id]
    if (!gid) continue
    ;(membersByGroup[gid] ??= []).push({ id: panel.id, title: panel.api.title ?? panel.id })
  }

  // Close the 3-dot menu when clicking outside it.
  useEffect(() => {
    if (!menuGroupId) return
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuGroupId(null)
      }
    }
    window.addEventListener('mousedown', handleClick)
    return () => window.removeEventListener('mousedown', handleClick)
  }, [menuGroupId])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!newName.trim()) return
    await createGroup(newName.trim(), newColor)
    setNewName('')
    setCreating(false)
  }

  function openCreate() {
    setNewName(`Group ${groups.length + 1}`)
    setCreating(true)
  }

  function startEdit(g: GroupDef) {
    setEditingGroup({ ...g })
    setMenuGroupId(null)
  }

  async function handleDelete(groupId: string) {
    setMenuGroupId(null)
    await deleteGroup(groupId)
  }

  async function handleEditSave(e: React.FormEvent) {
    e.preventDefault()
    if (!editingGroup || !editingGroup.name.trim()) return
    await updateGroupDef(editingGroup)
    setEditingGroup(null)
  }

  return (
    <div className="side-panel-slot">
      <div className="side-panel-slot__title-row">
        <span className="side-panel-slot__title-text">Groups</span>
        <button
          className="side-panel-slot__add-btn"
          onClick={() => (creating ? setCreating(false) : openCreate())}
          title="New group"
        >
          {creating ? '×' : '+'}
        </button>
      </div>

      {creating && (
        <form className="side-panel-slot__create-form" onSubmit={handleCreate}>
          <input
            className="side-panel-slot__input"
            placeholder="Group name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            autoFocus
          />
          <div className="side-panel-slot__colors">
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
          <button type="submit" className="side-panel-slot__submit-btn">Create group</button>
        </form>
      )}

      {groups.length === 0 && !creating ? (
        <div className="side-panel-slot__body">
          No groups yet — click + to create one, or right-click a tab.
        </div>
      ) : (
        <div className="side-panel-slot__list">
          {groups.map((g) => {
            const members = membersByGroup[g.id] ?? []
            const menuOpen = menuGroupId === g.id
            return (
              <div key={g.id} className="side-panel-group">
                <div className="side-panel-group__header">
                  <span className="side-panel-slot__group-dot" style={{ background: g.color }} />
                  <span className="side-panel-group__name">{g.name}</span>
                  <span className="side-panel-group__count">{members.length}</span>
                  {/* 3-dot menu */}
                  <div className="side-panel-group__menu-wrap" ref={menuOpen ? menuRef : undefined}>
                    <button
                      className="side-panel-group__dots-btn"
                      title="Group options"
                      onClick={() => setMenuGroupId(menuOpen ? null : g.id)}
                    >
                      ⋯
                    </button>
                    {menuOpen && (
                      <div className="side-panel-group__dots-menu">
                        <button
                          className="side-panel-group__dots-item"
                          onClick={() => startEdit(g)}
                        >
                          Edit group
                        </button>
                        <button
                          className="side-panel-group__dots-item side-panel-group__dots-item--danger"
                          onClick={() => handleDelete(g.id)}
                        >
                          Delete group
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {members.length === 0 ? (
                  <div className="side-panel-group__empty">No tabs in this window</div>
                ) : (
                  members.map((m) => (
                    <div key={m.id} className="side-panel-group__member">
                      <button className="side-panel-group__member-focus" onClick={() => focusPanel(m.id)} title="Focus tab">
                        <span className="side-panel-group__member-dot" style={{ background: g.color }} />
                        <span className="side-panel-group__member-title">{m.title}</span>
                      </button>
                      <button
                        className="side-panel-group__member-remove"
                        onClick={() => assignPanel(m.id, null)}
                        title="Remove from group"
                      >
                        ×
                      </button>
                    </div>
                  ))
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Edit group modal */}
      {editingGroup && createPortal(
        <div className="group-edit-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setEditingGroup(null) }}>
          <form className="group-edit-modal" onSubmit={handleEditSave}>
            <div className="group-edit-modal__title">Edit Group</div>
            <input
              className="side-panel-slot__input"
              placeholder="Group name"
              value={editingGroup.name}
              onChange={(e) => setEditingGroup({ ...editingGroup, name: e.target.value })}
              autoFocus
            />
            <div className="side-panel-slot__colors">
              {GROUP_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`shell-color-swatch${editingGroup.color === c ? ' shell-color-swatch--selected' : ''}`}
                  style={{ background: c }}
                  onClick={() => setEditingGroup({ ...editingGroup, color: c })}
                />
              ))}
            </div>
            <div className="group-edit-modal__actions">
              <button type="button" className="group-edit-modal__cancel" onClick={() => setEditingGroup(null)}>
                Cancel
              </button>
              <button type="submit" className="group-edit-modal__save">
                Save
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}
    </div>
  )
}

/** Lists every registered component; click to open it as a tab. */
export function ComponentsPanel() {
  const tabs = getAllTabs()
  return (
    <div className="side-panel-slot">
      <div className="side-panel-slot__title">Components</div>
      <div className="side-panel-slot__list">
        {tabs.map((def) => (
          <button key={def.id} className="side-panel-slot__list-item" onClick={() => openTab(def.id)}>
            <span className="side-panel-slot__list-icon">⊞</span>
            <span>{def.title}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** Shell settings (currently theme selection and layout reset). */
export function SettingsPanel() {
  const { theme, setTheme } = useTheme()
  return (
    <div className="side-panel-slot">
      <div className="side-panel-slot__title">Settings</div>
      <div className="settings-group">
        <div className="settings-group__label">Appearance</div>
        <div className="settings-theme-row">
          <button
            className={`settings-theme-btn${theme === 'dark' ? ' settings-theme-btn--active' : ''}`}
            onClick={() => setTheme('dark')}
          >
            Dark
          </button>
          <button
            className={`settings-theme-btn${theme === 'light' ? ' settings-theme-btn--active' : ''}`}
            onClick={() => setTheme('light')}
          >
            Light
          </button>
        </div>
      </div>
      <div className="settings-group">
        <div className="settings-group__label">Workspace</div>
        <button className="settings-reset-btn" onClick={resetLayout}>
          Reset layout
        </button>
      </div>
    </div>
  )
}

// ═══ Tabs (self-registering) ══════════════════════════════════════════════════

function WelcomeTab(_props: TabComponentProps) {
  return (
    <div className="welcome">
      <div className="welcome__inner">
        <h1 className="welcome__title">Dashboard Framework</h1>
        <p className="welcome__sub">
          A modular shell for Bloomberg-style dashboards. Fork it, register your components, and ship.
        </p>

        <pre className="welcome__code">{`// 1. Register a data source (once, at module level)
registerDataSource('prices', {
  fetch: () => fetch('/api/prices').then(r => r.json()),
  interval: 5000,  // poll every 5 s
})

// 2. Register your component
export default registerTab(MyChart, {
  id: 'my-chart',
  title: 'My Chart',
})

// 3. Consume the data source inside the component
function MyChart({ tabId, groupId }: TabComponentProps) {
  const { data, loading, error } = useDataSource('prices')
  if (loading) return <Spinner />
  return <Chart data={data} />
}

// 4. Or stream a local process (Electron only)
function LogViewer({ tabId }: TabComponentProps) {
  const { lines, running } = useStream(tabId, 'tail', ['-f', '/var/log/app.log'])
  return <pre>{lines.join('\\n')}</pre>
}

// 5. Group tabs — right-click any tab header to assign a group.
//    Tabs in the same group share live context:
const { context, emit } = useGroup(groupId)
emit({ ticker: 'AAPL' })
// → all tabs in the group receive this instantly, even across windows`}</pre>
      </div>
    </div>
  )
}

registerTab(WelcomeTab, { id: 'welcome', title: 'Welcome' })

function GroupContextTab({ groupId }: TabComponentProps) {
  const { context, emit } = useGroup(groupId)
  const groupDef = useGroupStore((s) => (groupId ? s.groupDefs[groupId] : null))
  const [newKey, setNewKey] = useState('')
  const [newVal, setNewVal] = useState('')

  function addPair(e: React.FormEvent) {
    e.preventDefault()
    if (!newKey.trim() || !groupId) return
    emit({ [newKey.trim()]: newVal })
    setNewKey('')
    setNewVal('')
  }

  // Emit undefined to signal removal — consumers should treat undefined as deleted.
  const removePair = (key: string) => emit({ [key]: undefined })

  if (!groupId) {
    return (
      <div className="group-ctx group-ctx--empty">
        <div className="group-ctx__empty-icon">◎</div>
        <p className="group-ctx__empty-title">Not connected to a group</p>
        <p className="group-ctx__empty-sub">
          Right-click this tab header → Group → select or create a group. Any key-value pairs you add
          will instantly appear in all other tabs assigned to the same group.
        </p>
      </div>
    )
  }

  const pairs = Object.entries(context).filter(([, v]) => v !== undefined)

  return (
    <div className="group-ctx">
      <div className="group-ctx__header">
        <span
          className="group-ctx__dot"
          style={{ '--dot-color': groupDef?.color ?? 'var(--shell-accent)' } as React.CSSProperties}
        />
        <span className="group-ctx__name">{groupDef?.name ?? groupId}</span>
        <span className="group-ctx__id">{groupId}</span>
      </div>

      <div className="group-ctx__body">
        {pairs.length === 0 ? (
          <p className="group-ctx__hint">
            No context yet — add a key-value pair below. Other tabs in this group will receive it live.
          </p>
        ) : (
          <table className="group-ctx__table">
            <thead>
              <tr><th>Key</th><th>Value</th><th /></tr>
            </thead>
            <tbody>
              {pairs.map(([k, v]) => (
                <tr key={k}>
                  <td className="group-ctx__key">{k}</td>
                  <td className="group-ctx__val">{String(v)}</td>
                  <td>
                    <button className="group-ctx__remove" onClick={() => removePair(k)} title="Remove">×</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <form className="group-ctx__add" onSubmit={addPair}>
        <input className="group-ctx__input" placeholder="key" value={newKey} onChange={(e) => setNewKey(e.target.value)} />
        <input className="group-ctx__input" placeholder="value" value={newVal} onChange={(e) => setNewVal(e.target.value)} />
        <button type="submit" className="group-ctx__add-btn">Add</button>
      </form>
    </div>
  )
}

registerTab(GroupContextTab, { id: 'group-context', title: 'Group Context' })
