/**
 * MDX Doc Generator Script
 *
 * Generates Storybook MDX documentation files for all components.
 * Pulls metadata from registry.json and extracts props/variants from source.
 *
 * Features:
 * - Deep prop extraction: arrays, callbacks, ReactNode, unions, complex objects
 * - Inline type definitions for array items and object shapes
 * - Compound component support (Accordion.Item, FAQ.Item, etc.)
 * - Code preview examples with Canvas sourceState="shown"
 * - CVA variant tables with story canvases
 *
 * Usage: pnpm -F @vllnt/ui storybook:generate-docs [--force] [--api-only] [--dry-run]
 *
 *   --api-only  refresh only the generated API parts of existing docs: the props tables (the
 *               text between the api-table markers, or, in a page without markers, the tables
 *               after `<Controls />`) and the `## Type Definitions` section, each only when
 *               nothing hand-written sits there. A page whose props table is hand-written
 *               gets only its `Props:` line, between the api-props markers. Other text is
 *               never touched.
 *   --dry-run   with --api-only, print what would change and write nothing.
 *
 * The relative imports end in `.ts` so the script also runs under plain Node (type stripping).
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import { basename, dirname, join, relative, sep } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'

import { type ApiRefresh, refreshApiTable, refreshPropsLine, refreshTypeDefinitions, wrapApiTable } from './lib/api-region.ts'
import { GENERATED_MARK } from './lib/definition-generator.ts'
import { importBlockNames } from './lib/docs-imports.ts'
import {
  type ComponentDirectory,
  cvaVariantNames,
  declarationEnd,
  describeAccepted,
  extractExports,
  extractTypeBlock,
  extractVariants,
  listComponentDirectories,
  parseMembers,
  type PropInfo as SourcePropInfo,
  readObjectType,
  skipCommentOrString,
  toPascalCase,
  type VariantInfo,
} from './lib/component-source.ts'
import { SHELL_PART_DIRS } from './lib/shell-parts.ts'
import { createTypeResolver, splitReferences, splitUnion, type TypeResolution } from './lib/type-resolver.ts'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const COMPONENTS_DIR = join(__dirname, '../src/components')
const REGISTRY_PATH = join(__dirname, '../../../apps/registry/registry.json')
const REPO_ROOT = join(__dirname, '../../..')
/** Where a type that stays named in a table is linked to: the file that declares it. */
const SOURCE_URL = 'https://github.com/vllnt/ui/blob/main/'
const REACT_NODE_IGNORED_PROP_NAMES = new Set(['children', 'className', 'ref', 'key', 'style'])
const NON_TRIVIAL_PROP_NAMES = new Set(['className', 'children', 'ref', 'key', 'style'])
const NON_TRIVIAL_NO_CHILDREN_PROP_NAMES = new Set(['className', 'ref', 'key', 'style'])

interface RegistryItem {
  name: string
  type: string
  title?: string
  description?: string
  category?: string
  dependencies?: string[]
  registryDependencies?: string[]
}

interface PropInfo extends SourcePropInfo {
  description: string
}

interface TypeDefinition {
  name: string
  fields: PropInfo[]
  source: string
  /** What the type takes besides its own fields, e.g. "Also accepts all native `<div>` element props." */
  accepts?: string
}

interface ComponentMeta {
  name: string
  dirName: string
  fileName: string
  title: string
  description: string
  category: string
  dependencies: string[]
  registryDependencies: string[]
  variants: VariantInfo[]
  props: PropInfo[]
  /** The type the component's function takes, which `props` are read from (`ContentCardProps` for BlogCard). */
  propsType?: string
  /** What the props type takes besides `props`, as one sentence. */
  accepts?: string
  /** Resolves a type written in the component source to what the tables show. */
  resolveType: (type: string) => TypeResolution
  exports: string[]
  /** Names the component's `@vllnt/ui/<dirName>` subpath exports, types included. */
  importable: Set<string>
  /** The runtime names the subpath exports: local name in the source -> exported name. */
  rootNames: Map<string, string>
  hasStories: boolean
  storyExports: string[]
  subComponents: SubComponentInfo[]
  typeDefinitions: TypeDefinition[]
  source: string
}

interface SubComponentInfo {
  name: string
  props: PropInfo[]
  description: string
}

function loadRegistry(): RegistryItem[] {
  try {
    const raw = JSON.parse(readFileSync(REGISTRY_PATH, 'utf8')) as { items: RegistryItem[] }
    return raw.items.filter((item) => item.type === 'registry:component')
  } catch {
    return []
  }
}

function toKebabCase(str: string): string {
  return str.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()
}

function classifyType(rawType: string): string {
  const t = rawType.trim()
  if (/^\(.*\)\[\]$/.test(t) && !t.includes('=>')) return 'array'
  if (t.includes('=>') || t.startsWith('(')) return 'callback'
  if (t === 'ReactNode' || t === 'React.ReactNode') return 'reactnode'
  if (splitUnion(t).length > 1) return 'union'
  if (t.endsWith('[]') || t.startsWith('Array<')) return 'array'
  if (t === 'boolean') return 'boolean'
  if (t === 'string' || t === 'number') return 'primitive'
  if (/^[A-Z]/.test(t)) return 'object'
  return 'other'
}

function describeType(prop: PropInfo, typeDefinitions: TypeDefinition[]): string {
  const t = prop.type.trim()
  const kind = classifyType(t)

  switch (kind) {
    case 'array': {
      const itemType = t.replace('[]', '').replace(/^Array<(.+)>$/, '$1').trim()
      const typeDef = typeDefinitions.find((td) => td.name === itemType)
      if (typeDef) {
        return `Array of \`${itemType}\` objects`
      }
      return `Array of \`${itemType}\``
    }
    case 'callback': {
      const argsMatch = t.match(/\(([^)]*)\)/)
      if (argsMatch?.[1]) {
        const params = argsMatch[1].trim()
        if (params === '') return 'Callback with no arguments'
        return `Callback: \`${t}\``
      }
      return `Callback function`
    }
    case 'reactnode':
      return 'React content (JSX, string, number, etc.)'
    case 'union': {
      const parts = splitUnion(t)
      const allStrings = parts.every((p) => p.startsWith('"') || p.startsWith("'"))
      if (allStrings) {
        return parts.map((p) => `\`${p.replace(/['"]/g, '')}\``).join(', ')
      }
      return parts.map((p) => `\`${p}\``).join(' or ')
    }
    case 'boolean':
      return `\`true\` or \`false\``
    case 'object': {
      const typeDef = typeDefinitions.find((td) => td.name === t)
      if (typeDef) return `\`${t}\` object`
      return `-`
    }
    default:
      return '-'
  }
}

function parsePropsFromBlock(block: string): PropInfo[] {
  return parseMembers(block)
    .filter(({ name, type }) => !(REACT_NODE_IGNORED_PROP_NAMES.has(name) && type === 'ReactNode'))
    .map((prop) => ({ ...prop, description: '' }))
}

function extractAllTypes(source: string): TypeDefinition[] {
  const types: TypeDefinition[] = []

  const typeRegex = /(?:export\s+)?type\s+(\w+)\s*(?:<[^{};]*?>)?\s*=/g
  let match
  while ((match = typeRegex.exec(source)) !== null) {
    const name = match[1]
    if (!name) continue
    const declaration = readObjectType(source, match.index + match[0].length)
    if (declaration) {
      const fields = parsePropsFromBlock(declaration.body)
      /** The cva variants the type does not declare itself; `level` on SeverityBadgeProps already has its own row. */
      const variantNames = (constant: string): string[] =>
        cvaVariantNames(source, constant).filter((variant) => !fields.some((field) => field.name === variant))
      const accepted = describeAccepted(`${declaration.head} ${declaration.tail}`, variantNames)
      types.push({ name, fields, source: declaration.body, ...(accepted ? { accepts: accepted } : {}) })
    }
  }

  const interfaceRegex = /(?:export\s+)?interface\s+(\w+)\s*(?:<[^{]*?>)?\s*(?:extends\s+[^{]+)?\{/g
  while ((match = interfaceRegex.exec(source)) !== null) {
    const name = match[1]
    if (!name) continue
    const block = extractTypeBlock(source, match.index + match[0].length - 1)
    if (block) {
      const fields = parsePropsFromBlock(block)
      types.push({ name, fields, source: block })
    }
  }

  return types
}

/** `<Name>Props`, matched ignoring case so `AIChatInputProps` belongs to `AiChatInput`. */
function findPropsType(componentName: string, allTypes: TypeDefinition[]): TypeDefinition | undefined {
  const wanted = `${componentName}Props`.toLowerCase()
  return allTypes.find((t) => t.name.toLowerCase() === wanted)
}

/**
 * Index of the `)` that closes the `(` at `open`, skipping strings and `/* … *\/` and `// …`
 * comments, so the apostrophe in `/* don't *\/` does not start a string.
 */
function closingParen(source: string, open: number): number {
  let depth = 0
  for (let index = open; index < source.length; index++) {
    const skipped = skipCommentOrString(source, index)
    if (skipped !== index) index = skipped
    else if (source[index] === '(') depth++
    else if (source[index] === ')' && --depth === 0) return index
  }
  return source.length
}

/**
 * The type annotating the first parameter of the component's function, read from its declaration:
 * `function BlogCard(props: ContentCardProps)` → `ContentCardProps`,
 * `const EraComparison = named("EraComparison", ({ … }: EraComparisonProps & …) =>` → `EraComparisonProps`.
 * Only the component's own parameter list is read (the first `(…)` followed by `=>` or a body),
 * so an unannotated one, `function Foo()` or `forwardRef<…, {…}>((props, ref) => …)`, gives
 * undefined, not the type of a later function in the file.
 */
export function parameterType(source: string, componentName: string): string | undefined {
  const declaration = new RegExp(`\\b(function|const)\\s+${componentName}\\b`).exec(source)
  if (!declaration) return undefined
  const start = declaration.index + declaration[0].length
  const end = declaration[1] === 'function' ? source.indexOf('(', start) + 1 : declarationEnd(source, start)
  for (let open = source.indexOf('(', start); open !== -1 && open < end; open = source.indexOf('(', open + 1)) {
    const close = closingParen(source, open)
    if (!/^\s*(?::[^=;{]+)?(?:=>|\{)/.test(source.slice(close + 1))) continue
    const list = source.slice(open + 1, close)
    const typed = /^\s*(?:(\{)|\w+\s*:\s*([A-Z]\w*))/.exec(list)
    if (typed?.[2] || !typed?.[1]) return typed?.[2]
    const brace = typed.index + typed[0].length - 1
    return /^\s*:\s*([A-Z]\w*)/.exec(list.slice(brace + extractTypeBlock(list, brace).length + 2))?.[1]
  }
  return undefined
}

/** The text after `=` of `type <name> = …`, or undefined when the file declares no such alias. */
function aliasText(source: string, name: string): string | undefined {
  const match = new RegExp(`\\btype\\s+${name}\\s*(?:<[^=]*?>)?\\s*=`).exec(source)
  if (!match) return undefined
  const start = match.index + match[0].length
  return source.slice(start, declarationEnd(source, start))
}

/**
 * The component's props, the type they are read from, and what that type accepts besides them:
 * `<Name>Props`, else the type the component's function takes (`parameterType`), else the file's
 * first `…Props…` object type, which is then not named. A taken type without its own fields
 * (`type EraComparisonProps = ComponentPropsWithoutRef<"section">`) gives no rows, only what it accepts.
 */
function extractProps(
  source: string,
  componentName: string,
  allTypes: TypeDefinition[]
): { accepts?: string; fields: PropInfo[]; typeName?: string } {
  const taken = parameterType(source, componentName)
  const typeDef = findPropsType(componentName, allTypes) ?? allTypes.find((t) => t.name === taken)
  if (typeDef) return { accepts: typeDef.accepts, fields: typeDef.fields, typeName: typeDef.name }
  const alias = taken ? aliasText(source, taken) : undefined
  if (taken && alias !== undefined) {
    return { accepts: describeAccepted(alias, (constant) => cvaVariantNames(source, constant)), fields: [], typeName: taken }
  }

  const match = source.match(/(?:type|interface)\s+(\w*Props\w*)\s*=?\s*\{/s)
  if (match?.index !== undefined) {
    const block = extractTypeBlock(source, match.index + match[0].length - 1)
    if (block) return { fields: parsePropsFromBlock(block) }
  }

  return { fields: [] }
}

function extractStoryExports(storySource: string): string[] {
  const exports: string[] = []
  const storyRegex = /export\s+const\s+(\w+)\s*[=:]/g
  let match

  while ((match = storyRegex.exec(storySource)) !== null) {
    const name = match[1]
    if (name && name !== 'default') exports.push(name)
  }

  return exports
}

/**
 * The parts a reader uses with the component: those attached to it (`Accordion.Item`), and
 * the functions named after it that the package exports (`rootNames`, local names). Private
 * parts are left out, since `@vllnt/ui` does not export them.
 */
function extractSubComponents(
  source: string,
  mainName: string,
  allTypes: TypeDefinition[],
  rootNames: Map<string, string>
): SubComponentInfo[] {
  const subComponents: SubComponentInfo[] = []
  const attachedImplNames = new Set<string>()
  const typesByName = new Map<string, TypeDefinition>()
  for (const typeDef of allTypes) {
    typesByName.set(typeDef.name, typeDef)
  }

  const attachRegex = new RegExp(`${mainName}\\.(\\w+)\\s*=\\s*(\\w+)`, 'g')
  let match
  while ((match = attachRegex.exec(source)) !== null) {
    const implName = match[2]
    if (!implName) continue
    attachedImplNames.add(implName)
    const propsTypeName = `${implName}Props`
    const typeDef = typesByName.get(propsTypeName)
    subComponents.push({
      name: `${mainName}.${match[1]}`,
      props: typeDef?.fields ?? [],
      description: '',
    })
  }

  const subCompRegex = /(?:const|function)\s+([A-Z]\w+)\s*(?:=\s*forwardRef|[\(:])/g
  while ((match = subCompRegex.exec(source)) !== null) {
    const name = match[1]
    if (!name || name.toLowerCase() === mainName.toLowerCase()) continue
    if (attachedImplNames.has(name) || !rootNames.has(name)) continue

    if (name.toLowerCase().startsWith(mainName.toLowerCase())) {
      const propsTypeName = `${name}Props`
      const typeDef = typesByName.get(propsTypeName)
      if (typeDef && typeDef.fields.length > 0) {
        subComponents.push({
          name,
          props: typeDef.fields,
          description: '',
        })
      }
    }
  }

  return subComponents
}

function extractStoryArgs(storySource: string, storyName: string): Record<string, string> | null {
  const regex = new RegExp(`export\\s+const\\s+${storyName}\\s*:\\s*Story\\s*=\\s*\\{([^}]*)\\}`, 's')
  const match = storySource.match(regex)
  if (!match?.[1]) return null

  const argsMatch = match[1].match(/args\s*:\s*\{([^}]*)\}/s)
  if (!argsMatch?.[1]) return null

  const args: Record<string, string> = {}
  const argRegex = /(\w+)\s*:\s*(?:"([^"]*)"|([\w.]+)|\[([^\]]*)\])/g
  let argMatch
  while ((argMatch = argRegex.exec(argsMatch[1])) !== null) {
    const key = argMatch[1] ?? ''
    const value = argMatch[2] ?? argMatch[3] ?? (argMatch[4] !== undefined ? `[${argMatch[4]}]` : '')
    if (key) args[key] = value
  }

  return Object.keys(args).length > 0 ? args : null
}

function generateUsageExample(component: ComponentMeta): string {
  const { name, exports, props, subComponents, typeDefinitions, source } = component
  const lines: string[] = []

  const hasArrayProps = props.some((p) => classifyType(p.type) === 'array')
  const hasCallbackProps = props.some((p) => classifyType(p.type) === 'callback')
  const isCompound = subComponents.length > 0

  if (hasArrayProps) {
    return generateArrayPropsExample(component)
  }

  if (isCompound) {
    return generateCompoundExample(component)
  }

  lines.push(`<${name}`)

  const nonTrivialProps = props.filter(
    (p) => p.required && !NON_TRIVIAL_PROP_NAMES.has(p.name)
  )

  for (const prop of nonTrivialProps) {
    const kind = classifyType(prop.type)
    switch (kind) {
      case 'primitive':
        lines.push(`  ${prop.name}="${exampleValue(prop)}"`)
        break
      case 'boolean':
        lines.push(`  ${prop.name}`)
        break
      case 'callback':
        lines.push(`  ${prop.name}={${exampleCallback(prop)}}`)
        break
      case 'union': {
        const parts = prop.type.split('|').map((p) => p.trim())
        const allStrings = parts.every((p) => p.startsWith('"') || p.startsWith("'"))
        if (allStrings) {
          const firstVal = parts[0]?.replace(/['"]/g, '') ?? ''
          lines.push(`  ${prop.name}="${firstVal}"`)
        }
        break
      }
      default:
        break
    }
  }

  const hasChildren = source.includes('{children}') || source.includes('...props') || /\bchildren\b/.test(source)

  if (hasChildren) {
    if (lines.length > 1) {
      lines.push(`>`)
      lines.push(`  ${exampleChildren(name)}`)
      lines.push(`</${name}>`)
    } else {
      lines[0] = `<${name}>${exampleChildren(name)}</${name}>`
    }
  } else {
    if (lines.length > 1) {
      lines.push(`/>`)
    } else {
      lines[0] = `<${name} />`
    }
  }

  return lines.join('\n')
}

function generateCompoundExample(component: ComponentMeta): string {
  const { name, subComponents, props } = component
  const lines: string[] = []

  const mainProps = props.filter(
    (p) => p.required && !NON_TRIVIAL_PROP_NAMES.has(p.name)
  )
  const mainPropsStr = mainProps.map((p) => {
    const kind = classifyType(p.type)
    if (kind === 'union') {
      const first = p.type.split('|')[0]?.trim().replace(/['"]/g, '') ?? ''
      return `${p.name}="${first}"`
    }
    return `${p.name}="${exampleValue(p)}"`
  }).join(' ')

  lines.push(`<${name}${mainPropsStr ? ` ${mainPropsStr}` : ''}>`)

  const dotSubs: SubComponentInfo[] = []
  for (const sub of subComponents) {
    if (sub.name.split('.').length > 1) {
      dotSubs.push(sub)
    }
  }
  const subs = dotSubs.length > 0 ? dotSubs : subComponents

  for (const sub of subs) {
    let hasChildren = false
    let hasQuestion = false
    for (const prop of sub.props) {
      if (prop.name === 'children') hasChildren = true
      if (prop.name === 'question') hasQuestion = true
    }

    const requiredProps = sub.props.filter(
      (p) => p.required && !NON_TRIVIAL_PROP_NAMES.has(p.name)
    )
    const propsStr = requiredProps.map((p) => {
      if (p.name === 'value') return `value="item-1"`
      if (p.name === 'question') return `question="A question?"`
      return `${p.name}="${exampleValue(p)}"`
    }).join(' ')

    if (hasChildren || hasQuestion) {
      lines.push(`  <${sub.name}${propsStr ? ` ${propsStr}` : ''}>`)
      lines.push(`    Content here`)
      lines.push(`  </${sub.name}>`)
    } else {
      lines.push(`  <${sub.name}${propsStr ? ` ${propsStr}` : ''} />`)
    }
  }

  lines.push(`</${name}>`)
  return lines.join('\n')
}

function generateArrayPropsExample(component: ComponentMeta): string {
  const { name, props, typeDefinitions } = component
  const lines: string[] = []

  const arrayProp = props.find((p) => classifyType(p.type) === 'array')
  if (!arrayProp) return `<${name} />`

  const itemType = arrayProp.type.replace('[]', '').replace(/^Array<(.+)>$/, '$1').trim()
  const typeDef = typeDefinitions.find((td) => td.name === itemType)

  if (typeDef) {
    lines.push(`const ${arrayProp.name} = [`)
    lines.push(`  {`)
    for (const field of typeDef.fields) {
      lines.push(`    ${field.name}: ${exampleFieldValue(field)},`)
    }
    lines.push(`  },`)
    lines.push(`]`)
    lines.push(``)
  } else {
    lines.push(`const ${arrayProp.name} = [${examplePlainItem(itemType)}]`, ``)
  }

  lines.push(`<${name}`)
  for (const prop of props) {
    if (prop.name === arrayProp.name) {
      lines.push(`  ${prop.name}={${arrayProp.name}}`)
    } else if (prop.required && !NON_TRIVIAL_PROP_NAMES.has(prop.name)) {
      const kind = classifyType(prop.type)
      if (kind === 'primitive') {
        lines.push(`  ${prop.name}="${exampleValue(prop)}"`)
      } else if (kind === 'callback') {
        lines.push(`  ${prop.name}={${exampleCallback(prop)}}`)
      }
    }
  }
  lines.push(`/>`)

  return lines.join('\n')
}

/**
 * One item for an array of plain values: `"value"` for `string[]`, the first member for
 * `("a" | "b")[]`. Empty for any other item type, whose shape the example cannot know.
 */
function examplePlainItem(itemType: string): string {
  const type = itemType.replace(/^\((.*)\)$/s, '$1').trim()
  const first = splitUnion(type)[0] ?? ''
  if (/^(?:"[^"]*"|'[^']*'|-?\d+(?:\.\d+)?|true|false)$/.test(first)) return first
  if (['string', 'number', 'boolean', 'ReactNode', 'React.ReactNode'].includes(type)) {
    return exampleFieldValue({ description: '', name: '', required: true, type })
  }
  return ''
}

function exampleValue(prop: PropInfo): string {
  if (prop.name.includes('title') || prop.name.includes('Title')) return 'My Title'
  if (prop.name.includes('label') || prop.name.includes('Label')) return 'Label'
  if (prop.name.includes('question')) return 'What is React?'
  if (prop.name.includes('description') || prop.name.includes('Description')) return 'A short description'
  if (prop.name.includes('name') || prop.name.includes('Name')) return 'example'
  if (prop.name.includes('href') || prop.name.includes('url') || prop.name.includes('Url')) return '/example'
  if (prop.name.includes('placeholder')) return 'Type here...'
  if (prop.name.includes('key') || prop.name.includes('Key') || prop.name.includes('id') || prop.name.includes('Id')) return 'unique-id'
  if (prop.type === 'number') return '0'
  return 'value'
}

function exampleCallback(prop: PropInfo): string {
  const argsMatch = prop.type.match(/\(([^)]*)\)/)
  if (argsMatch?.[1]) {
    const params = argsMatch[1].trim()
    if (params === '') return '() => {}'
    const paramNames = params.split(',').map((p) => p.split(':')[0]?.trim() ?? 'v')
    return `(${paramNames.join(', ')}) => console.log(${paramNames.join(', ')})`
  }
  return '() => {}'
}

function exampleFieldValue(field: PropInfo): string {
  const kind = classifyType(field.type)
  if (field.name === 'id') return `"1"`
  if (field.name === 'label' || field.name === 'title') return `"Example item"`
  if (field.name === 'description') return `"A description"`
  if (field.name === 'correct') return `true`
  if (field.name === 'explanation') return `"Explanation text"`
  if (field.name === 'href' || field.name === 'url') return `"/example"`
  if (field.name === 'slug') return `"example-slug"`
  if (field.name === 'question') return `"A question?"`
  if (kind === 'primitive') {
    if (field.type === 'string') return `"value"`
    if (field.type === 'number') return `0`
    return `"value"`
  }
  if (kind === 'boolean') return `false`
  if (kind === 'reactnode') return `"Content"`
  if (kind === 'array') return `[]`
  return `"value"`
}

function exampleChildren(name: string): string {
  const lower = name.toLowerCase()
  if (lower.includes('button')) return 'Click me'
  if (lower.includes('badge')) return 'Badge'
  if (lower.includes('alert')) return 'This is an alert message.'
  if (lower.includes('card')) return '...'
  if (lower.includes('dialog')) return '...'
  if (lower.includes('tooltip')) return 'Hover me'
  return `${name} content`
}

/**
 * A page of a site shell part may not hold this repo's URL (`shell-brand-guard.test.ts`), so
 * the types that stay named there are not linked: the resolver reports none as declared.
 */
function unlinkedInShellParts(
  dirPath: string,
  resolveType: (type: string) => TypeResolution
): (type: string) => TypeResolution {
  const inShellPart = SHELL_PART_DIRS.includes(relative(COMPONENTS_DIR, dirPath).split(sep).join('/'))
  return inShellPart ? (type) => ({ ...resolveType(type), declared: {} }) : resolveType
}

/** What each component directory's subpath exports. */
export type ImportableNames = Map<string, { importable: Set<string>; rootNames: Map<string, string> }>

/**
 * The names each component directory's subpath exports (`blog-card` → `BlogCard`, `ContentCard`, …),
 * and for the runtime ones the local name each comes from (`progress-card`: `ContentCard` → `ProgressCard`).
 *
 * `subpaths.ts` loads the `typescript` package, so it is imported here and not at the top: the
 * tests import this file in the Repo Checks job, which installs no packages.
 */
async function loadImportableNames(): Promise<ImportableNames> {
  const { collectSubpaths } = await import('./subpaths.ts')
  const subpaths = collectSubpaths(
    readFileSync(join(COMPONENTS_DIR, 'index.ts'), 'utf-8'),
    readFileSync(join(COMPONENTS_DIR, '../index.ts'), 'utf-8')
  )
  return new Map(
    subpaths.map((subpath) => {
      const entries = subpath.modules.flatMap((module) => module.names)
      const rootNames = new Map(entries.map((entry) => [entry.local, entry.exported]))
      return [subpath.name, { importable: new Set([...subpath.types, ...rootNames.values()]), rootNames }]
    })
  )
}

export function analyzeComponent(
  dirPath: string,
  registryItems: RegistryItem[],
  importableNames: ImportableNames
): ComponentMeta | null {
  const dirName = basename(dirPath)
  const sources = readdirSync(dirPath).filter(
    (f) => /\.tsx?$/.test(f) && !f.includes('.test.') && !f.includes('.visual.') && !f.includes('.stories.')
  )
  const files = sources.filter((f) => f.endsWith('.tsx'))

  let mainFile = files.find((f) => f === `${dirName}.tsx`)
  if (!mainFile) mainFile = files.find((f) => f.endsWith('.tsx'))
  if (!mainFile) return null

  const filePath = join(dirPath, mainFile)
  if (!existsSync(filePath)) return null

  const source = readFileSync(filePath, 'utf-8')
  const fileName = mainFile.replace('.tsx', '')
  const name = toPascalCase(fileName)

  const registryItem = registryItems.find((item) => item.name === dirName)

  const allTypes = extractAllTypes(source)
  const exports = extractExports(source)
  const { accepts, fields: props, typeName: propsType } = extractProps(source, name, allTypes)
  const { importable, rootNames } = importableNames.get(dirName) ?? { importable: new Set<string>(), rootNames: new Map<string, string>() }
  const subComponents = extractSubComponents(source, name, allTypes, rootNames)

  const propsTypeNames = new Set<string>([`${name}Props`, ...(propsType ? [propsType] : [])])
  for (const sc of subComponents) {
    const parts = sc.name.split('.')
    const scName = parts.length > 1 ? parts[parts.length - 1] ?? '' : sc.name
    propsTypeNames.add(`${scName}Props`)
  }
  const attachRegex2 = new RegExp(`${name}\\.(\\w+)\\s*=\\s*(\\w+)`, 'g')
  let m2
  while ((m2 = attachRegex2.exec(source)) !== null) {
    if (m2[2]) propsTypeNames.add(`${m2[2]}Props`)
  }

  const typeDefinitions = allTypes.filter(
    (t) => !propsTypeNames.has(t.name) && !t.name.includes('Context') && t.fields.length > 0
  )

  const storyFile = join(dirPath, `${fileName}.stories.tsx`)
  const hasStories = existsSync(storyFile)
  let storyExports: string[] = []
  if (hasStories) {
    const storySource = readFileSync(storyFile, 'utf-8')
    storyExports = extractStoryExports(storySource)
  }

  return {
    name,
    dirName,
    fileName,
    title: registryItem?.title ?? name,
    description: registryItem?.description ?? '',
    category: registryItem?.category
      ? registryItem.category.charAt(0).toUpperCase() + registryItem.category.slice(1)
      : 'Components',
    dependencies: registryItem?.dependencies ?? [],
    registryDependencies: registryItem?.registryDependencies ?? [],
    variants: extractVariants(source),
    props,
    propsType,
    accepts,
    resolveType: unlinkedInShellParts(
      dirPath,
      createTypeResolver(
        filePath,
        (path) => (existsSync(path) ? readFileSync(path, 'utf-8') : undefined),
        sources.map((f) => join(dirPath, f))
      )
    ),
    exports,
    importable,
    rootNames,
    hasStories,
    storyExports,
    subComponents,
    typeDefinitions,
    source,
  }
}

/**
 * For a table cell: types and descriptions sit in inline code spans, where `<`, `>` and `{` are
 * literal, but a bare `|` still splits the cell. So only `|` and `\` need escaping.
 */
function escapeForMdxTable(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/\|/g, '\\|')
}

const TABLE_HEADER = `| Prop | Type | Required | Description |`
const TABLE_DIVIDER = `| ---- | ---- | -------- | ----------- |`
const FIELD_HEADER = `| Field | Type | Required | Description |`
const FIELD_DIVIDER = `| ----- | ---- | -------- | ----------- |`
const TABLE_ROW = /^\| `([^`]+)` \| (.+) \| (Yes|No) \| (.*) \|$/

/**
 * The Type cell: the resolved type in code spans, and each type this repo declares that stays
 * named as a link to the file that declares it, e.g. ``[`ChecklistItem`](https://…/checklist.tsx)`[]` ``.
 */
function typeCell({ declared, text }: TypeResolution): string {
  return splitReferences(text, Object.keys(declared))
    .map((part) => {
      const file = part.reference ? declared[part.reference] : undefined
      return part.reference && file
        ? `[\`${part.reference}\`](${SOURCE_URL}${relative(REPO_ROOT, file)})`
        : `\`${escapeForMdxTable(part.text)}\``
    })
    .join('')
}

/** The type a Type cell shows, without the code spans and the links. */
function typeOfCell(cell: string): string {
  return cell
    .replace(/\[`([^`]*)`\]\([^)]*\)/g, '$1')
    .replace(/`/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\\\|/g, '|')
    .replace(/\\\\/g, '\\')
}

/**
 * True for a line the generator writes in a props or field table: the header, the divider, or a row
 * whose description is what `describeType` gives for its own type. A row with any other
 * description was written by hand.
 */
function isGeneratedTableLine(line: string, typeDefinitions: TypeDefinition[]): boolean {
  if ([TABLE_HEADER, TABLE_DIVIDER, FIELD_HEADER, FIELD_DIVIDER].includes(line)) return true
  const row = TABLE_ROW.exec(line)
  if (!row) return false
  const [, name = '', cell = '', required = '', description = ''] = row
  const written = describeType({ name, type: typeOfCell(cell), required: required === 'Yes', description: '' }, typeDefinitions)
  return escapeForMdxTable(written) === description
}

function propsTable(
  fields: PropInfo[],
  typeDefinitions: TypeDefinition[],
  resolveType: (type: string) => TypeResolution
): string[] {
  const rows = fields.filter((p) => !NON_TRIVIAL_NO_CHILDREN_PROP_NAMES.has(p.name))
  if (rows.length === 0) return []
  return [
    TABLE_HEADER,
    TABLE_DIVIDER,
    ...rows.map((prop) => {
      const resolved = resolveType(prop.type)
      const description = describeType({ ...prop, type: resolved.text }, typeDefinitions)
      return `| \`${prop.name}\` | ${typeCell(resolved)} | ${prop.required ? 'Yes' : 'No'} | ${escapeForMdxTable(description)} |`
    }),
    '',
  ]
}

/**
 * The generated part of `## API Reference`: the name of the props type when the package exports
 * it (`Props: \`ContentCardProps\``, so readers can import it), the props table, one line on what
 * else the props type accepts, then one table per sub-component. Empty when there is nothing to show.
 */
function apiTableBlock({
  accepts,
  importable,
  props,
  propsType,
  resolveType,
  subComponents,
  typeDefinitions,
}: ComponentMeta): string {
  const lines = propsTable(props, typeDefinitions, resolveType)
  if (lines.length > 0 || accepts) {
    if (propsType && importable.has(propsType)) lines.unshift(`Props: \`${propsType}\``, '')
    if (accepts) lines.push(accepts, '')
  }
  for (const sub of subComponents) {
    lines.push(`### ${sub.name}`, '', ...propsTable(sub.props, typeDefinitions, resolveType))
  }
  return lines.join('\n').trimEnd()
}

/**
 * The object types of the component file a reader can use: those the component's subpath
 * exports, and those a documented prop takes, directly or through the fields of another
 * such type. Internal helpers (layout geometry, the props of private parts) are left out,
 * since `import { type X } from "@vllnt/ui"` fails for them.
 */
function documentedTypes({ importable, props, subComponents, typeDefinitions }: ComponentMeta): TypeDefinition[] {
  const byName = new Map(typeDefinitions.map((typeDef) => [typeDef.name, typeDef]))
  const shown = new Set<string>()
  const visit = (types: string[]): void => {
    for (const name of types.flatMap((type) => type.match(/\b[A-Z]\w*\b/g) ?? [])) {
      const typeDef = byName.get(name)
      if (!typeDef || shown.has(name)) continue
      shown.add(name)
      visit(typeDef.fields.map((field) => field.type))
    }
  }
  visit([...props, ...subComponents.flatMap((sub) => sub.props)].map((prop) => prop.type))
  visit(typeDefinitions.filter((typeDef) => importable.has(typeDef.name)).map((typeDef) => typeDef.name))
  return typeDefinitions.filter((typeDef) => shown.has(typeDef.name))
}

/**
 * The `## Type Definitions` section: each documented object type of the component file
 * (`documentedTypes`), or only those in `names` when given, as code and as a field table.
 * Empty when there is none.
 */
function typeDefinitionsBlock(component: ComponentMeta, names?: string[]): string {
  const { resolveType, typeDefinitions } = component
  const wanted = names ? new Set(names) : undefined
  const shown = documentedTypes(component).filter((typeDef) => !wanted || wanted.has(typeDef.name))
  if (shown.length === 0) return ''
  const lines = ['## Type Definitions', '']
  for (const typeDef of shown) {
    lines.push(`### ${typeDef.name}`, '', '```tsx', `type ${typeDef.name} = {`)
    for (const field of typeDef.fields) {
      lines.push(`  ${field.name}${field.required ? '' : '?'}: ${field.type}${field.comment ? ` // ${field.comment}` : ''}`)
    }
    lines.push('}', '```', '')
    if (typeDef.fields.length > 0) {
      lines.push(FIELD_HEADER, FIELD_DIVIDER)
      for (const field of typeDef.fields) {
        const resolved = resolveType(field.type)
        const desc = escapeForMdxTable(describeType({ ...field, type: resolved.text }, typeDefinitions))
        lines.push(`| \`${field.name}\` | ${typeCell(resolved)} | ${field.required ? 'Yes' : 'No'} | ${desc} |`)
      }
      lines.push('')
    }
  }
  return lines.join('\n').trimEnd()
}

export function generateMdx(component: ComponentMeta): string {
  const {
    name,
    fileName,
    title,
    description,
    variants,
    props,
    exports,
    dependencies,
    registryDependencies,
    storyExports,
    dirName,
    subComponents,
    rootNames,
  } = component

  const lines: string[] = []

  lines.push(`import { Meta, Primary, Controls, Story, Canvas, Source } from '@storybook/addon-docs/blocks'`)
  lines.push(`import * as Stories from './${fileName}.stories'`)
  lines.push('')
  lines.push(`<Meta of={Stories} />`)
  lines.push('')

  lines.push(`# ${title}`)
  lines.push('')
  if (description) {
    lines.push(description)
    lines.push('')
  }

  lines.push(`<Primary />`)
  lines.push('')

  lines.push(`## Installation`)
  lines.push('')
  lines.push('```bash')
  lines.push(`pnpm dlx shadcn@latest add https://ui.vllnt.com/r/${dirName}.json`)
  lines.push('```')
  lines.push('')

  lines.push(`## Import`)
  lines.push('')
  lines.push('```tsx')
  const allExports = importBlockNames(
    [...exports, ...subComponents.map((sub) => sub.name).filter((subName) => !subName.includes('.'))],
    rootNames
  )
  if (allExports.length > 3) {
    lines.push(`import {`)
    for (const exp of allExports) {
      lines.push(`  ${exp},`)
    }
    lines.push(`} from '@vllnt/ui'`)
  } else if (allExports.length > 0) {
    lines.push(`import { ${allExports.join(', ')} } from '@vllnt/ui'`)
  } else {
    lines.push(`import { ${name} } from '@vllnt/ui'`)
  }
  lines.push('```')
  lines.push('')

  const usageExample = generateUsageExample(component)
  lines.push(`## Usage`)
  lines.push('')
  lines.push('```tsx')
  lines.push(usageExample)
  lines.push('```')
  lines.push('')

  if (storyExports.includes('Default')) {
    lines.push(`<Canvas of={Stories.Default} sourceState="shown" />`)
    lines.push('')
  }

  lines.push(`## API Reference`)
  lines.push('')

  if (props.length > 0 && subComponents.length > 0) {
    lines.push(`### ${name}`)
    lines.push('')
  }

  lines.push(`<Controls />`)
  lines.push('')

  const apiTables = apiTableBlock(component)
  if (apiTables) {
    lines.push(wrapApiTable(apiTables))
    lines.push('')
  }

  const typeSection = typeDefinitionsBlock(component)
  if (typeSection) {
    lines.push(typeSection)
    lines.push('')
  }

  if (variants.length > 0) {
    lines.push(`## Variants`)
    lines.push('')
    for (const variant of variants) {
      lines.push(`### ${variant.name}`)
      lines.push('')
      lines.push(`| Value | Default |`)
      lines.push(`| ----- | ------- |`)
      for (const value of variant.values) {
        lines.push(`| \`${value}\` | ${value === variant.defaultValue ? 'Yes' : '-'} |`)
      }
      lines.push('')

      const variantStories = storyExports.filter((s) => {
        const lower = s.toLowerCase()
        return lower.startsWith(variant.name.toLowerCase())
      })
      if (variantStories.length > 0) {
        for (const storyName of variantStories) {
          lines.push(`<Canvas of={Stories.${storyName}} sourceState="shown" />`)
          lines.push('')
        }
      }
    }
  }

  const shownStories = new Set<string>(['Default'])
  if (variants.length > 0) {
    for (const variant of variants) {
      for (const storyName of storyExports) {
        if (storyName.toLowerCase().startsWith(variant.name.toLowerCase())) {
          shownStories.add(storyName)
        }
      }
    }
  }

  const remainingStories = storyExports.filter((s) => !shownStories.has(s))
  if (remainingStories.length > 0) {
    lines.push(`## Examples`)
    lines.push('')
    for (const storyName of remainingStories) {
      const displayName = storyName.replace(/([A-Z])/g, ' $1').trim()
      lines.push(`### ${displayName}`)
      lines.push('')
      lines.push(`<Canvas of={Stories.${storyName}} sourceState="shown" />`)
      lines.push('')
    }
  }

  if (dependencies.length > 0 || registryDependencies.length > 0) {
    lines.push(`## Dependencies`)
    lines.push('')
    if (dependencies.length > 0) {
      lines.push(`**npm packages:**`)
      for (const dep of dependencies) {
        lines.push(`- \`${dep}\``)
      }
      lines.push('')
    }
    if (registryDependencies.length > 0) {
      lines.push(`**Registry components:**`)
      for (const dep of registryDependencies) {
        lines.push(`- \`${dep}\``)
      }
      lines.push('')
    }
  }

  return lines.join('\n') + '\n'
}

function isManualDoc(filePath: string): boolean {
  if (!existsSync(filePath)) return false
  const firstLine = readFileSync(filePath, 'utf-8').split('\n')[0] ?? ''
  return firstLine.includes('{/* manual */}') || firstLine.includes(GENERATED_MARK)
}

/**
 * `--api-only` for one page: the page with its props table (or only its `Props:` line, when the
 * table is hand-written) and its type definitions refreshed, and why any part was kept.
 */
export function refreshDocPage(component: ComponentMeta, original: string): { mdx: string; reasons: string[] } {
  const isGenerated = (line: string): boolean => isGeneratedTableLine(line, component.typeDefinitions)
  const block = apiTableBlock(component)
  const propsLine = block.startsWith('Props: ') ? (block.split('\n')[0] ?? '') : ''
  const refreshes: ((mdx: string) => ApiRefresh)[] = [
    (mdx) => (block ? refreshApiTable(mdx, block, isGenerated) : { reason: 'no props table to generate' }),
    (mdx) => refreshPropsLine(mdx, propsLine),
    (mdx) => refreshTypeDefinitions(mdx, (names) => typeDefinitionsBlock(component, names), isGenerated),
  ]
  const reasons: string[] = []
  const mdx = refreshes.reduce((current, refresh) => {
    const result = refresh(current)
    if ('reason' in result) reasons.push(result.reason)
    return 'reason' in result ? current : result.mdx
  }, original)
  return { mdx, reasons }
}

/** `--api-only`: refreshes the props tables and type definitions of the docs that exist, and nothing else in them. */
function refreshApiDocs(
  componentDirs: ComponentDirectory[],
  registryItems: RegistryItem[],
  importableNames: ImportableNames,
  dryRun: boolean
): void {
  const counts = { skipped: 0, unchanged: 0, updated: 0 }

  for (const { name: dir, path: dirPath } of componentDirs) {
    const component = analyzeComponent(dirPath, registryItems, importableNames)
    const docPath = component ? join(dirPath, `${component.fileName}.mdx`) : undefined
    const skip = (reason: string): void => {
      console.log(`  SKIP ${dir}: ${reason}`)
      counts.skipped++
    }

    if (!component || !docPath || !existsSync(docPath)) {
      skip('no component file or doc')
    } else if (isManualDoc(docPath)) {
      skip('manual or generated doc')
    } else {
      const original = readFileSync(docPath, 'utf-8')
      const { mdx, reasons } = refreshDocPage(component, original)
      if (mdx !== original) {
        if (!dryRun) writeFileSync(docPath, mdx)
        console.log(`  ${dryRun ? 'WOULD UPDATE' : 'UPDATE'} ${dir}${reasons.length > 0 ? ` (kept: ${reasons.join('; ')})` : ''}`)
        counts.updated++
      } else if (reasons.length > 0) {
        skip(reasons.join('; '))
      } else {
        counts.unchanged++
      }
    }
  }

  console.log(`\nSummary${dryRun ? ' (dry run, nothing written)' : ''}:`)
  console.log(`  Updated:   ${counts.updated}`)
  console.log(`  Unchanged: ${counts.unchanged}`)
  console.log(`  Skipped:   ${counts.skipped}`)
}

async function main(): Promise<void> {
  const forceRegenerate = process.argv.includes('--force')
  const registryItems = loadRegistry()
  const componentDirs = listComponentDirectories(COMPONENTS_DIR)
  const importableNames = await loadImportableNames()

  if (process.argv.includes('--api-only')) {
    console.log('Refreshing API tables...\n')
    refreshApiDocs(componentDirs, registryItems, importableNames, process.argv.includes('--dry-run'))
    return
  }

  console.log('Generating MDX docs...\n')
  if (forceRegenerate) {
    console.log('Force mode: overwriting docs (except {/* manual */} files)\n')
  }

  let generated = 0
  let skipped = 0
  const stats = { withTypes: 0, withSubComponents: 0, withVariants: 0, withArrayProps: 0 }

  for (const { name: dir, path: dirPath } of componentDirs) {
    const component = analyzeComponent(dirPath, registryItems, importableNames)

    if (!component) {
      console.log(`  SKIP ${dir}: no component file found`)
      skipped++
      continue
    }

    if (!component.hasStories) {
      console.log(`  SKIP ${component.name}: no stories file`)
      skipped++
      continue
    }

    const docPath = join(dirPath, `${component.fileName}.mdx`)

    if (existsSync(docPath)) {
      if (isManualDoc(docPath)) {
        console.log(`  SKIP ${component.name}: manual or generated doc (preserved)`)
        skipped++
        continue
      }
      if (!forceRegenerate) {
        console.log(`  SKIP ${component.name}: doc exists (use --force to overwrite)`)
        skipped++
        continue
      }
    }

    const mdx = generateMdx(component)
    writeFileSync(docPath, mdx)

    if (component.typeDefinitions.length > 0) stats.withTypes++
    if (component.subComponents.length > 0) stats.withSubComponents++
    if (component.variants.length > 0) stats.withVariants++
    if (component.props.some((p) => classifyType(p.type) === 'array')) stats.withArrayProps++

    const features = [
      `${component.variants.length}v`,
      `${component.props.length}p`,
      `${component.subComponents.length}sub`,
      `${component.typeDefinitions.length}types`,
      `${component.storyExports.length}stories`,
    ].join(' ')

    console.log(`  GEN ${component.name}: ${features}`)
    generated++
  }

  console.log(`\nSummary:`)
  console.log(`  Generated: ${generated}`)
  console.log(`  Skipped:   ${skipped}`)
  console.log(`  Total:     ${componentDirs.length}`)
  console.log(`\nFeatures:`)
  console.log(`  With type definitions: ${stats.withTypes}`)
  console.log(`  With sub-components:   ${stats.withSubComponents}`)
  console.log(`  With CVA variants:     ${stats.withVariants}`)
  console.log(`  With array props:      ${stats.withArrayProps}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(console.error)
}
