/**
 * RegistryInspector — a dev-only tab that shows everything currently registered
 * with the framework: tabs (with open buttons), data sources, and live groups
 * with their shared context. Registered only in dev builds (import.meta.env.DEV);
 * the registerTab call below is tree-shaken out of production.
 *
 * Open it from the + menu (it appears as "Dev Inspector"), or `openTab('__dev')`.
 */
import { getAllTabs, openTab, registerTab } from '../workspace'
import { getAllDataSourceIds } from '../datasources'
import { useGroupStore } from '../groups'
import type { TabComponentProps } from '../types'

function RegistryInspector(_props: TabComponentProps) {
  const tabs = getAllTabs()
  const dataSources = getAllDataSourceIds()
  const groupDefs = useGroupStore((s) => s.groupDefs)
  const groupContexts = useGroupStore((s) => s.groupContexts)
  const groups = Object.values(groupDefs)

  return (
    <div className="dev-inspector">
      <div className="dev-inspector__title">Dev Inspector</div>
      <div className="dev-inspector__sub">Live view of everything registered with the framework. Dev builds only.</div>

      <section>
        <div className="dev-inspector__section-title">Tabs ({tabs.length})</div>
        {tabs.length === 0 ? (
          <div className="dev-inspector__empty">No tabs registered</div>
        ) : (
          tabs.map((t) => (
            <div key={t.id} className="dev-inspector__row">
              <span>{t.title}</span>
              <span className="dev-inspector__id">{t.id}</span>
              <button className="dev-inspector__open" onClick={() => openTab(t.id)}>Open</button>
            </div>
          ))
        )}
      </section>

      <section>
        <div className="dev-inspector__section-title">Data sources ({dataSources.length})</div>
        {dataSources.length === 0 ? (
          <div className="dev-inspector__empty">No data sources registered</div>
        ) : (
          dataSources.map((id) => (
            <div key={id} className="dev-inspector__row">
              <span className="dev-inspector__id">{id}</span>
            </div>
          ))
        )}
      </section>

      <section>
        <div className="dev-inspector__section-title">Groups ({groups.length})</div>
        {groups.length === 0 ? (
          <div className="dev-inspector__empty">No groups created</div>
        ) : (
          groups.map((g) => (
            <div key={g.id} className="dev-inspector__row">
              <span className="shell-group-dot" style={{ background: g.color }} />
              <span>{g.name}</span>
              <span className="dev-inspector__id">
                {JSON.stringify(groupContexts[g.id] ?? {})}
              </span>
            </div>
          ))
        )}
      </section>
    </div>
  )
}

if (import.meta.env.DEV) {
  registerTab(RegistryInspector, { id: '__dev', title: 'Dev Inspector' })
}

export default RegistryInspector
