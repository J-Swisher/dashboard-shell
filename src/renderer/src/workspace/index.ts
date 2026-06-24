/**
 * Workspace — the tiling/tabs/pop-out engine and tab registry. One of the
 * framework's four core features.
 */
export { default as Workspace } from './Workspace'
export { registerTab, getTab, getAllTabs } from './registry'
export { openTab, focusPanel, closeActiveTab, getWorkspaceApi, setWorkspaceApi } from './api'
export type { InitialTab, DefaultTab } from './bootstrap'
