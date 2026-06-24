/**
 * CustomTabHeader — the tab strip item. Always shows a dot; it lights up in the
 * group's color when the panel is grouped. Right-click opens the group/window
 * context menu. The × button closes the tab without starting a drag.
 */
import { useState } from 'react'
import type { IDockviewPanelProps } from 'dockview'
import { useGroupStore } from '../groups'
import { setDragSource } from './useDragToPopout'
import { TabContextMenu } from './TabContextMenu'

export function CustomTabHeader(props: IDockviewPanelProps) {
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
