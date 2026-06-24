#!/usr/bin/env node
/**
 * Scaffold a new dashboard component (a registered tab).
 *
 *   npm run new:component MyChart
 *   npm run new:component MyChart --title "My Chart" --id my-chart
 *
 * Writes src/renderer/src/components/<Name>.tsx with a registerTab() stub and
 * prints the one-line import to add to App.tsx. Does not modify App.tsx (so it
 * never surprises you) — it just tells you what to paste.
 */
import { mkdirSync, existsSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

const args = parseArgs(process.argv.slice(2))
const Name = args._[0]

if (!Name || !/^[A-Za-z][A-Za-z0-9]*$/.test(Name)) {
  console.error('Usage: npm run new:component <PascalCaseName> [--id kebab-id] [--title "Title"]')
  process.exit(1)
}

const kebab = Name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
const id = args.id ?? kebab
const title = args.title ?? Name.replace(/([a-z0-9])([A-Z])/g, '$1 $2')

const dir = join(root, 'src/renderer/src/components')
const file = join(dir, `${Name}.tsx`)

if (existsSync(file)) {
  console.error(`Refusing to overwrite existing file: ${file}`)
  process.exit(1)
}

const contents = `/**
 * ${Name} — a dashboard component (registered tab).
 * Open it via the + button, the Components panel, or openTab('${id}').
 */
import { registerTab } from '../workspace'
import type { TabComponentProps } from '../types'

function ${Name}({ tabId, groupId, componentState }: TabComponentProps) {
  return (
    <div style={{ padding: 16 }}>
      <h2>${title}</h2>
      <p>Edit me in src/renderer/src/components/${Name}.tsx</p>
    </div>
  )
}

export default registerTab(${Name}, { id: '${id}', title: '${title}' })
`

mkdirSync(dir, { recursive: true })
writeFileSync(file, contents)

console.log(`\n✓ Created src/renderer/src/components/${Name}.tsx`)
console.log(`\nAdd this import to src/renderer/src/App.tsx to register it:\n`)
console.log(`    import './components/${Name}'\n`)
console.log(`Then open it with openTab('${id}'), or add { tabId: '${id}' } to defaultTabs.\n`)
