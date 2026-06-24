/**
 * Data layer — REST polling / WebSocket subscriptions / child-process streams.
 * One of the framework's four core features: attaching data to a component is
 * one register + one hook.
 */
export { registerDataSource, getDataSource, getAllDataSourceIds } from './registry'
export type { DataSourceDef } from './registry'
export { useDataSource } from './useDataSource'
export type { DataSourceState } from './useDataSource'
export { useStream } from './useStream'
export type { StreamState } from './useStream'
