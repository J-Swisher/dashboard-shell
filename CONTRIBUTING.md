# Contributing

## Who should contribute here

This repo is a **framework**, not an application. It provides the shell — multi-window management, tabs, data abstractions, theming, and IPC — so that forks can focus on content.

**Relevant contributions:**
- Bugs in the tab system, group sync, IPC bridge, data source layer, or layout persistence
- Framework capabilities that belong in the shell (new layout primitives, additional IPC abstractions, etc.)
- Documentation improvements

**Not relevant here:**
- Issues specific to your fork (app-level content, your API integrations, custom panels)
- Feature requests that add opinion about what a dashboard should contain — those belong in forks

## Development setup

```bash
git clone https://github.com/your-username/dashboard-framework
cd dashboard-framework
npm install
npm run dev
```

The dev server starts Electron with hot module reload. Changes to renderer files (React/CSS) update instantly; changes to `src/main/index.ts` or `src/preload/index.ts` require a restart.

```bash
npm run typecheck   # check both main and renderer
npm run build       # production build
```

## Architecture constraints

Before contributing framework code, understand the design philosophy:

**8 flat renderer files, no subfolders.** The renderer is intentionally flat:

```
src/renderer/src/
  App.tsx          ← fork edits this
  shell.tsx        ← window chrome
  workspace.tsx    ← tab system
  datasources.tsx  ← data layer
  groups.tsx       ← cross-window state
  examples.tsx     ← demo content (forks delete this)
  types.ts
  globals.css
```

This makes the structure immediately legible for fork authors. New framework concerns go into this flat structure, not into subfolders.

**Empty shell.** The framework should not know what kind of dashboard it is running. No domain-specific logic, no opinionated default layout, no assumed data shape. `App.tsx` and `examples.tsx` are the only files that express opinion, and forks are expected to replace them.

**No new public abstractions without discussion.** Opening an issue before adding a new exported function keeps the API surface small and deliberate.

## PR guidelines

1. `npm run typecheck` must pass — no new type errors
2. Describe **why** in the PR description, not just what changed
3. Keep diffs small — one concern per PR
4. If the change touches a public API (`registerTab`, `registerDataSource`, `openTab`, `useGroup`, etc.), update the README accordingly
5. Maintain the flat-file structure — no new source subfolders without discussion

## Issue guidelines

**Bugs:** Include repro steps, expected vs. actual behavior, and your environment (OS, Node version, Electron version). Use the bug report template.

**Features:** Describe the problem first, then the proposed solution. Use the feature request template and check the scope constraint before filing.
