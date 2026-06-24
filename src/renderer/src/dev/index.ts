/**
 * Dev support — agent/developer-facing tooling that only activates in dev
 * builds: a registry inspector tab and the dev-warning toast surface.
 */
import './RegistryInspector' // self-registers the __dev tab (dev builds only)

export { DevToasts } from './DevToasts'
export { devWarn } from './devWarn'
