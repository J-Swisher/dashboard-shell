# Dashboard Framework

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Electron](https://img.shields.io/badge/Electron-31-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)

<!-- Add a screenshot here: ![Dashboard Framework screenshot](docs/screenshot.png) -->

## What is this?

Dashboard Framework is a desktop application shell built on Electron + React that handles everything a professional dashboard needs — resizable dockable tabs, multi-window popouts, cross-window shared state, REST/WebSocket/process data sources, and dark/light theming — so you can focus entirely on your content.

The design goal is `fork → register your components → connect your data → ship`.

## Features

- **DockView tab system** — VSCode-lineage dockable panels; drag to split, drag to a popout window
- **Multi-window** — Pop any tab into its own window and drag it back
- **Groups** — Link tabs with live shared context (broadcast a selected ticker to all charts in a group, across all windows)
- **Data sources** — `registerDataSource()` for REST polling and WebSocket subscriptions; `useStream()` for local child processes
- **Menu bar** — File/Edit/View/Help ship present-but-blank; add items (with submenus, separators, and keyboard accelerators) from `App.tsx`
- **Dark + light theme** — Synced across all windows at runtime; all tokens are CSS custom properties you can override
- **Fresh every launch** — The framework persists nothing to disk: no saved layout, theme, or panel sizes. Every launch starts from your `defaultTabs`
- **Dev support** — Typed extension APIs, in-app dev-mode warnings, a `__dev` registry inspector tab, and a `npm run new:component` scaffolder
- **TypeScript throughout** — No `any` in framework code; full types for every public API
- **Keyboard shortcuts** — Ctrl+W close tab, Ctrl+T new tab, Ctrl+B toggle side panel

## Getting started

**Prerequisites:** Node.js 18+, npm 9+

```bash
git clone https://github.com/your-username/dashboard-framework
cd dashboard-framework
npm install
npm run dev
```

You'll see the framework running with the demo content. Keep reading to replace it with yours.

## Forking guide

### 1. Use this template

Click **Use this template** on GitHub (or fork it). Clone the result and run `npm install && npm run dev`.

### 2. Register your first component

Scaffold one in a second:

```bash
npm run new:component MyChart
```

…or write it by hand. Calling `registerTab()` at module level registers it in the global tab catalog:

```tsx
// src/renderer/src/components/MyChart.tsx
import { registerTab } from '../workspace'
import type { TabComponentProps } from '../types'

function MyChart({ tabId, groupId, componentState }: TabComponentProps) {
  return <div>My Chart — tabId: {tabId}</div>
}

export default registerTab(MyChart, { id: 'my-chart', title: 'My Chart' })
```

Import it in `App.tsx` to trigger registration:

```tsx
// src/renderer/src/App.tsx
import './components/MyChart'
```

Then open it from anywhere with `openTab('my-chart')`, or add it to `defaultTabs` in `App.tsx` so it opens on startup.

### 3. Connect a data source

Register a data source at module level — same pattern as `registerTab`:

```tsx
// src/renderer/src/data.ts
import { registerDataSource } from './datasources'

registerDataSource('prices', {
  fetch: () => fetch('https://api.example.com/prices').then(r => r.json()),
  interval: 5000,  // poll every 5 seconds
})
```

Consume it in your component:

```tsx
import { useDataSource } from './datasources'

function MyChart({ tabId }: TabComponentProps) {
  const { data, loading, error } = useDataSource<PriceList>('prices')
  if (loading) return <div>Loading...</div>
  if (error) return <div>Error: {error.message}</div>
  return <Chart data={data} />
}
```

For a WebSocket or any push source, use `subscribe` instead of `fetch`:

```tsx
registerDataSource('live-feed', {
  subscribe: (cb) => {
    const ws = new WebSocket('wss://feeds.example.com/prices')
    ws.onmessage = (e) => cb(JSON.parse(e.data))
    return () => ws.close()  // return cleanup
  }
})
```

### 4. Stream a local process (optional)

`useStream` spawns a child process and delivers stdout line-by-line. Useful for tailing logs, running scripts, or piping data from native tools.

```tsx
import { useStream } from './datasources'

function LogViewer({ tabId }: TabComponentProps) {
  const { lines, running, stop } = useStream(
    `log-${tabId}`,       // unique id — use tabId to scope per instance
    'tail',
    ['-f', '/var/log/app.log']
  )
  return (
    <div>
      <div>{running ? 'Streaming...' : 'Stopped'} <button onClick={stop}>Stop</button></div>
      <pre>{lines.join('\n')}</pre>
    </div>
  )
}
```

### 5. Configure the shell

`src/renderer/src/App.tsx` is the only framework file you configure. Wire up your panels, menus, header, footer, and default tabs.

**Side panels** — each entry needs a developer-supplied `icon` (any React node), a `label`, and optional `content` (omit content for a plain "home" button):

```tsx
// src/renderer/src/App.tsx
import { DashboardLayout, WindowControls, MenuBar, type PanelDef, type MenuDef } from './shell'
import { GroupsPanel, SettingsPanel } from './examples'  // or your own
import MyPanel from './my-panel'

const panels: PanelDef[] = [
  { id: 'my-panel',  icon: <MyIcon />,      label: 'My Panel',  content: <MyPanel /> },
  { id: 'groups',    icon: <GroupsIcon />,  label: 'Groups',    content: <GroupsPanel /> },
  { id: 'settings',  icon: <GearIcon />,    label: 'Settings',  content: <SettingsPanel /> },
]
```

**Menu bar** — File/Edit/View/Help ship blank. Add `items` (with `accelerator`, nested `items` for submenus, or `separator: true`):

```tsx
const menus: MenuDef[] = [
  { id: 'file', label: 'File', items: [
    { id: 'new', label: 'New Tab', accelerator: 'Ctrl+T', action: () => openTab('my-chart') },
    { id: 'sep', separator: true },
    { id: 'close', label: 'Close Tab', accelerator: 'Ctrl+W', action: closeActiveTab },
  ]},
  { id: 'edit', label: 'Edit', items: [] },
  { id: 'view', label: 'View', items: [] },
  { id: 'help', label: 'Help', items: [] },
]

const headerContent = (
  <>
    <div className="header-left">
      <span className="header-title">My Dashboard</span>
      <MenuBar menus={menus} />
    </div>
    <div className="header-right"><WindowControls /></div>
  </>
)

// In <DashboardLayout>:
defaultTabs={[{ tabId: 'my-chart' }]}
```

### 6. Use groups for cross-tab state

Groups let tabs share live context — useful for coordinating selection state (e.g., a selected symbol, time range, or filter) across multiple charts.

Right-click any tab header → Group → assign or create a group. Then in your component:

```tsx
import { useGroup } from './groups'

function MyChart({ tabId, groupId }: TabComponentProps) {
  const { context, emit } = useGroup(groupId)

  // Read shared state (live-updates when any tab in the group emits)
  const symbol = context.symbol as string | undefined

  // Broadcast to all tabs in the group (including other windows)
  function selectSymbol(s: string) {
    emit({ symbol: s })
  }

  return <Chart symbol={symbol} onSelect={selectSymbol} />
}
```

### 7. Remove the examples

Once you have your own content, delete the `src/renderer/src/examples/` folder, remove its import (and the icon/panel imports) from `App.tsx`, and drop `import './styles/examples.css'` from `main.tsx`. That folder is the only thing that ships demo content — the framework itself is empty.

### 8. Retheme

All visual tokens are CSS custom properties in `src/renderer/src/styles/tokens.css`. Override them on `:root[data-theme="dark"]` and `:root[data-theme="light"]`:

```css
:root[data-theme="dark"] {
  --shell-accent: #f97316;       /* your brand color */
  --shell-bg: #0f0f0f;           /* app background */
  --shell-bg-secondary: #1a1a1a;
  /* ... */
}
```

> The DockView host carries a `dockview-theme-dark|light` class so every `--dv-*` variable resolves; your `:root[data-theme]` overrides then customize the palette. Keep that class (set in `workspace/Workspace.tsx`) — removing it is what caused the old dark-mode "blue background".

---

## API reference

### `registerTab(component, options)`

Registers a React component as an openable workspace tab. Call at module level.

```ts
registerTab(MyChart, { id: 'my-chart', title: 'My Chart' })
```

Returns the component unchanged (for re-export).

### `openTab(tabId, opts?)`

Opens a registered tab in the active workspace.

```ts
openTab('my-chart', {
  title: 'AAPL Chart',                    // optional override
  groupId: 'g-123',                        // optional: assign to group on open
  componentState: { symbol: 'AAPL' },      // optional: passed as props
})
```

### `registerDataSource(id, def)`

Registers a data source. `fetch` + `interval` = polling. `subscribe` = push/reactive.

```ts
// Polling
registerDataSource('prices', {
  fetch: async () => myApi.getPrices(),
  interval: 5000,
})

// Subscribe (WebSocket, EventEmitter, etc.)
registerDataSource('live', {
  subscribe: (cb) => {
    const ws = new WebSocket('wss://...')
    ws.onmessage = (e) => cb(JSON.parse(e.data))
    return () => ws.close()
  }
})
```

### `useDataSource<T>(id)`

Consumes a registered data source. Manages loading state, error state, polling, and cleanup automatically.

```ts
const { data, loading, error, refresh } = useDataSource<T>('prices')
```

### `useStream(id, cmd, args?)`

Spawns a local child process and streams stdout line-by-line. Electron only. The process is killed on component unmount.

```ts
const { lines, running, error, stop } = useStream('my-proc', 'ping', ['-c', '5', 'localhost'])
```

`id` scopes the stream — use a stable unique value per component instance (e.g. `` `proc-${tabId}` ``).

### `useGroup(groupId?)`

Subscribes to a group's shared context. Context updates broadcast to all tabs in the group across all windows.

```ts
const { context, emit } = useGroup(groupId)

// Read
const ticker = context.ticker as string

// Write (broadcast to all group members)
emit({ ticker: 'AAPL' })
```

### `TabComponentProps`

All registered components receive these props:

```ts
interface TabComponentProps {
  tabId: string                              // the registered id
  groupId?: string                           // assigned group (if any)
  componentState?: Record<string, unknown>   // passed via openTab()
}
```

---

## Architecture

The renderer is organized into **feature folders** so you can find and extend the right piece by concern. Each folder has an `index.ts` barrel — import from the folder (`./shell`, `./workspace`, …), not deep paths.

```
src/renderer/src/
  App.tsx            ← THE file a fork configures (panels, menus, header/footer, default tabs)
  types.ts           ← shared public types
  styles/            ← tokens.css (theme) · base · shell · workspace · examples.css
  shell/             ← chrome + layout: providers, layout, header (+ menu), footer, nav
  workspace/         ← tiling/tabs/pop-out engine + tab registry  (core)
  groups/            ← cross-window shared live context (Zustand + IPC)  (core)
  datasources/       ← registerDataSource, useDataSource, useStream  (core)
  dev/               ← dev-only registry inspector + warning toasts
  examples/          ← demo tabs, panels, and icons — DELETE in a fork
```

| Area | Role | What a fork does |
|---|---|---|
| `App.tsx` | Shell configuration — panels, menus, layout, default tabs | **Edit this** |
| `examples/` | Demo tabs, side panels, and nav icons | **Delete and replace** |
| `styles/` | All styling; theme tokens in `tokens.css` | **Retheme freely** |
| `shell/` | Theme, window chrome, menu bar, layout | Read-only |
| `workspace/` | Tab registry, DockView host, shortcuts, drag-to-popout | Read-only |
| `datasources/` | Data source registry, `useDataSource`, `useStream` | Read-only |
| `groups/` | Cross-window shared state (Zustand + IPC) | Read-only |
| `dev/` | Registry inspector + dev warnings (dev builds only) | Read-only |
| `types.ts` | TypeScript interfaces | Extend as needed |

Electron-side:

| File | Role |
|---|---|
| `src/main/index.ts` | Window management, group state authority, stream process spawning |
| `src/preload/index.ts` | `window.dashboardApi` IPC bridge (context-isolated) |

**Data flow:**
- Tab components register themselves at module load via `registerTab()`
- Data sources register at module load via `registerDataSource()`
- `App.tsx` imports these modules (triggering registration) and configures the shell
- The main process is the authority for group state and active streams; windows hydrate from it on load and sync changes via IPC
- Nothing is persisted to disk — every launch starts fresh from `defaultTabs`

---

## Scripts

```bash
npm run dev               # Electron dev server with HMR
npm run build             # Production build
npm run preview           # Preview production build
npm run typecheck         # TypeScript check (main + renderer)
npm run new:component Foo # Scaffold a new registered-tab component
```

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT — see [LICENSE](LICENSE).