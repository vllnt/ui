/**
 * 'use client' Directive Check
 *
 * Verifies every component source file that uses React hooks, JSX event
 * handlers or browser globals (window, document, ...) starts with a
 * `'use client'` directive. Components without the directive crash Next.js
 * App Router consumers (React Server Components cannot use hooks, attach
 * handlers or read browser globals).
 *
 * Scans `src/components/**\/*.tsx` (excluding stories/tests/visual stubs),
 * plus the framework adapter (`src/lib/ui-adapter.tsx`, `src/adapters/**\/*.tsx`), and
 * fails with exit code 1 if any such file lacks the directive in its prologue
 * (before any imports).
 *
 * It also runs the reverse check (issue #989): a file that carries the
 * directive but shows no client need fails too. A needless directive makes a
 * component a client module, so a Next.js server component that renders it
 * ships its code plus `cn` (about 6 KB gzip) as client JS for nothing.
 *
 * Usage: pnpm -F @vllnt/ui check:use-client
 */

import { readFileSync, readdirSync, statSync } from 'fs'
import { dirname, join, relative } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const PACKAGE_ROOT = join(__dirname, '..')
const COMPONENTS_DIR = join(PACKAGE_ROOT, 'src/components')
const ADAPTERS_DIR = join(PACKAGE_ROOT, 'src/adapters')
/** Client modules outside the component tree: the framework adapter and its context. */
const ADAPTER_FILES = [join(PACKAGE_ROOT, 'src/lib/ui-adapter.tsx')]

const REACT_HOOK_PATTERN =
  /\b(?:[A-Za-z_$][A-Za-z0-9_$]*\s*\.\s*)?use[A-Z][A-Za-z0-9_]*(?:\s*<[^\n]*>)?\s*\(/

const USE_CLIENT_PATTERN = /^['"]use client['"];?$/
const ARROW_TOKEN_PATTERN = /=>/
const BLOCK_COMMENT_END_PATTERN = /\*\//

const EXCLUDED_SUFFIXES = [
  '.stories.tsx',
  '.test.tsx',
  '.visual.tsx',
  '.visual.fixture.tsx',
  '.spec.tsx',
]

function collectTsxFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry)
    const entryStat = statSync(fullPath)
    if (entryStat.isDirectory()) {
      collectTsxFiles(fullPath, acc)
      continue
    }
    if (!entry.endsWith('.tsx')) continue
    if (EXCLUDED_SUFFIXES.some((suffix) => entry.endsWith(suffix))) continue
    acc.push(fullPath)
  }
  return acc
}

/**
 * Replaces a matched template literal with its `${...}` expression contents,
 * blanking the literal text portions while preserving newlines so line
 * counting is unaffected. Hook calls embedded inside expressions remain
 * detectable by downstream scanning.
 */
function stripTemplateLiteral(literal: string): string {
  let out = ''
  let i = 0
  while (i < literal.length) {
    const ch = literal[i]
    if (ch === '\\' && i + 1 < literal.length) {
      out += literal[i + 1] === '\n' ? ' \n' : '  '
      i += 2
      continue
    }
    if (ch === '$' && literal[i + 1] === '{') {
      let depth = 1
      let j = i + 2
      while (j < literal.length && depth > 0) {
        const c = literal[j]
        if (c === '{') depth++
        else if (c === '}') {
          depth--
          if (depth === 0) break
        }
        j++
      }
      out += '  ' + literal.slice(i + 2, j) + ' '
      i = j + 1
      continue
    }
    out += ch === '\n' ? '\n' : ' '
    i++
  }
  return out
}

/**
 * Removes string literals, block comments, and line comments from source so
 * that hook-like text inside those constructs does not trigger false positives.
 * Template literals retain their `${...}` expression contents because hook
 * calls inside interpolations are real code. Order: strings first (prevents
 * `"/* ..."` from being eaten by block-comment regex), then block comments,
 * then line comments.
 */
export function stripNonCode(source: string): string {
  let result = source
  result = result.replace(/`(?:[^`\\]|\\.)*`/g, stripTemplateLiteral)
  result = result.replace(/"(?:[^"\\]|\\.)*"/g, '""')
  result = result.replace(/'(?:[^'\\]|\\.)*'/g, "''")
  result = result.replace(/\/\*[\s\S]*?\*\//g, (m) =>
    m.replace(/[^\n]/g, ' '),
  )
  result = result.replace(/\/\/.*/g, '')
  return result
}

/**
 * Matches lines that *start* a custom hook definition (function declaration,
 * arrow function, or function expression) so their bodies can be skipped.
 * Deliberately excludes `const useX = someHookCall(...)` assignments where
 * the RHS is a call expression rather than a function literal.
 */
const HOOK_DEF_LINE_PATTERN =
  /(?:function\s+use[A-Z][A-Za-z0-9_]*|(?:const|let|var)\s+use[A-Z][A-Za-z0-9_]*(?:\s*:\s*[^=]+?)?\s*=\s*(?:async\s+)?(?:<[^>]*>\s*)?(?:\([^)]*\)|[A-Za-z_$][A-Za-z0-9_$]*)(?:\s*:\s*[^=]+?)?\s*=>|(?:const|let|var)\s+use[A-Z][A-Za-z0-9_]*(?:\s*:\s*[^=]+?)?\s*=\s*(?:async\s+)?function)/

/**
 * Matches arrow hook definitions whose expression body is on the same line
 * (e.g. `const useFoo = () => useBar()`). Used to avoid leaving the parser
 * in a "waiting for body" state after a complete one-line definition.
 */
const ARROW_INLINE_BODY_PATTERN = /=>\s*[^\s{]/
const SPLIT_HOOK_ASSIGNMENT_PATTERN =
  /(?:const|let|var)\s+use[A-Z][A-Za-z0-9_]*(?:\s*:\s*[^=]+?)?\s*=\s*$/
const HOOK_DEF_CONTINUATION_PATTERN =
  /^(?:async\s+)?(?:<[^>]*>\s*)?(?:\([^)]*\)|[A-Za-z_$][A-Za-z0-9_$]*)(?:\s*:\s*[^=]+?)?\s*=>|^(?:async\s+)?function\b/
const TOP_LEVEL_STATEMENT_START_PATTERN =
  /^(?:export\s+)?(?:async\s+)?(?:function|const|let|var|class|import|type|interface|enum)\b/

/**
 * Collapses newlines inside the type-argument list of a hook call (e.g.
 * `useState<\n  "left" | "right" | null\n>(null)`) onto a single line so
 * the per-line scanner can match it via `REACT_HOOK_PATTERN`. Preserves
 * total newline count by appending the elided newlines after the call so
 * downstream depth tracking and line numbers remain consistent. This uses a
 * small angle-bracket scanner so function-type generics like
 * `useState<(() => void) | null>(null)` are preserved and still detected.
 */
export function collapseMultilineGenericHookCalls(source: string): string {
  const hookStartPattern =
    /\b(?:[A-Za-z_$][A-Za-z0-9_$]*\s*\.\s*)?use[A-Z][A-Za-z0-9_]*\s*</g

  let result = ''
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = hookStartPattern.exec(source)) !== null) {
    const start = match.index
    const typeArgsStart = hookStartPattern.lastIndex
    let angleDepth = 1
    let cursor = typeArgsStart

    while (cursor < source.length && angleDepth > 0) {
      const ch = source[cursor]
      if (ch === '<') angleDepth++
      else if (ch === '>' && source[cursor - 1] !== '=') angleDepth--
      cursor++
    }

    if (angleDepth !== 0) continue

    let suffixCursor = cursor
    while (suffixCursor < source.length && /\s/.test(source[suffixCursor])) {
      suffixCursor++
    }

    if (source[suffixCursor] !== '(') continue

    const inner = source.slice(typeArgsStart, cursor - 1)
    const gap = source.slice(cursor, suffixCursor)
    result += source.slice(lastIndex, start)

    const innerNewlines = inner.match(/\n/g)?.length ?? 0
    const gapNewlines = gap.match(/\n/g)?.length ?? 0
    if (innerNewlines > 0 || gapNewlines > 0) {
      const newlines = innerNewlines + gapNewlines
      result +=
        source.slice(start, typeArgsStart) +
        inner.replace(/\n/g, ' ') +
        source.slice(cursor - 1, cursor) +
        '(' +
        '\n'.repeat(newlines)
    } else {
      result += source.slice(start, suffixCursor + 1)
    }

    lastIndex = suffixCursor + 1
    hookStartPattern.lastIndex = suffixCursor + 1
  }

  result += source.slice(lastIndex)
  return result
}

/**
 * Returns true when the source file contains actual React hook *calls*,
 * excluding hook function/variable *definitions* and text in
 * comments or string literals.
 */
export function fileUsesHooks(source: string): boolean {
  const stripped = collapseMultilineGenericHookCalls(stripNonCode(source))
  let depth = 0
  let hookBodyDepth = -1
  let pendingHookDef = false
  let pendingArrowHookDef = false
  let pendingHookAssignment = false

  for (const line of stripped.split(/\r?\n/)) {
    const trimmed = line.trim()
    const opens = (line.match(/\{/g) ?? []).length
    const closes = (line.match(/\}/g) ?? []).length

    if (hookBodyDepth >= 0) {
      depth += opens - closes
      if (depth <= hookBodyDepth) hookBodyDepth = -1
      continue
    }

    if (pendingHookAssignment) {
      if (trimmed.length === 0) continue
      pendingHookAssignment = false
      if (HOOK_DEF_CONTINUATION_PATTERN.test(trimmed)) {
        pendingHookDef = true
        pendingArrowHookDef = ARROW_TOKEN_PATTERN.test(trimmed)
      }
    }

    if (pendingHookDef) {
      if (
        pendingArrowHookDef &&
        trimmed.length > 0 &&
        TOP_LEVEL_STATEMENT_START_PATTERN.test(trimmed)
      ) {
        pendingHookDef = false
        pendingArrowHookDef = false
      } else if (opens > closes) {
        hookBodyDepth = depth
        pendingHookDef = false
        pendingArrowHookDef = false
        depth += opens - closes
        continue
      } else {
        depth += opens - closes
        if (opens > 0 && opens === closes && trimmed.length > 0) {
          pendingHookDef = false
          pendingArrowHookDef = false
        }
        continue
      }
    }

    if (HOOK_DEF_LINE_PATTERN.test(line)) {
      const inlineBody = ARROW_INLINE_BODY_PATTERN.test(line)
      const isArrowHookDef = ARROW_TOKEN_PATTERN.test(line)
      const balancedBraces = opens > 0 && opens === closes
      if (opens > closes) {
        hookBodyDepth = depth
      } else if (!inlineBody && !balancedBraces) {
        pendingHookDef = true
        pendingArrowHookDef = isArrowHookDef
      }
      depth += opens - closes
      continue
    }

    if (SPLIT_HOOK_ASSIGNMENT_PATTERN.test(trimmed)) {
      pendingHookAssignment = true
      depth += opens - closes
      continue
    }

    depth += opens - closes
    const defMatch = /(?:function|const|let|var)\s+use[A-Z][A-Za-z0-9_]*/.exec(line)
    const checkLine = defMatch ? line.slice(defMatch.index + defMatch[0].length) : line
    if (REACT_HOOK_PATTERN.test(checkLine)) return true
  }

  return false
}

/**
 * Matches an event-handler JSX prop with a value. `onX={onX}` (same name on
 * both sides) is a plain forward of a prop and is not flagged by itself.
 */
// Known limits (regex, not a parser): the handler value match stops at the first
// `}`, so handlers with nested braces are only partly inspected; `window` /
// `document` used in type positions can be flagged as false positives.
const HANDLER_PROP_PATTERN = /\b(on[A-Z][A-Za-z0-9]*)\s*=\s*\{\s*([^}]*?)\s*\}/g
const BROWSER_GLOBAL_PATTERN =
  /(?<!typeof\s)(?<![.\w$])(?:window|document|navigator|localStorage|sessionStorage)\b(?!\s*:)/

/**
 * Returns true when the file wires JSX event handlers or reads browser
 * globals. Server Components cannot do either, so such a file needs the
 * directive even when it calls no hook. Same-name prop forwarding
 * (`onClick={onClick}`) and `typeof window` guards are not counted.
 */
export function fileUsesClientOnlyApis(source: string): boolean {
  const stripped = stripNonCode(source)
  const handlers = [...stripped.matchAll(HANDLER_PROP_PATTERN)]
  if (handlers.some(([, name, value]) => value !== name)) return true
  return BROWSER_GLOBAL_PATTERN.test(stripped)
}

/**
 * Returns true when `'use client'` appears in the directive prologue — i.e.
 * before any import or non-comment code. Leading blank lines, `//` comments,
 * and `/* … *\/` block comments (including those whose body lines lack a
 * leading `*`) are skipped.
 */
export function hasUseClientDirective(source: string): boolean {
  let inBlockComment = false
  for (const raw of source.split(/\r?\n/)) {
    let trimmed = raw.trim()
    if (trimmed.length === 0) continue

    if (inBlockComment) {
      const blockEnd = trimmed.search(BLOCK_COMMENT_END_PATTERN)
      if (blockEnd === -1) continue
      inBlockComment = false
      trimmed = trimmed.slice(blockEnd + 2).trim()
      if (trimmed.length === 0) continue
    }

    if (trimmed.startsWith('//')) continue

    while (trimmed.startsWith('/*')) {
      const blockEnd = trimmed.search(BLOCK_COMMENT_END_PATTERN)
      if (blockEnd === -1) {
        inBlockComment = true
        trimmed = ''
        break
      }
      trimmed = trimmed.slice(blockEnd + 2).trim()
      if (trimmed.length === 0) break
    }

    if (trimmed.length === 0) continue

    const directiveCandidate = trimmed
      .replace(/\s*\/\/.*$/, '')
      .replace(/\s*\/\*.*\*\/\s*$/, '')
      .trim()
    return USE_CLIENT_PATTERN.test(directiveCandidate)
  }
  return false
}

/**
 * Signals that a file may need the client even though it calls no hook and
 * wires no new handler. The reverse check only counts them as reasons to keep
 * the directive; the forward check never requires the directive for them.
 */
const CLIENT_SIGNAL_PATTERNS = [
  /\bon[A-Z][A-Za-z0-9]*\s*=\s*\{/,
  /\b(?:lazy|createContext|use)\s*\(/,
  /\bextends\s+(?:React\s*\.\s*)?(?:Pure)?Component\b/,
]

const FUNCTION_DECLARATION_PATTERN = /\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)/g
const BINDING_PATTERN = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]*)?=\s*/g

/**
 * A `{` that opens a JSX prop value (`prop={`) or a JSX child (`>{` after a
 * tag, not `=>`; `}{` after another child).
 */
const JSX_CONTAINER_OPEN = String.raw`(?:=|(?<!=)>|\})\s*\{\s*`

/** An arrow function's start: optional `async`, then `x =>` or `(`. */
const ARROW_START_PATTERN = /^(?:async\s+)?(?:[A-Za-z_$][\w$]*\s*=>|(?:<[^<>]*>\s*)?\()/

/**
 * Returns true when the text after a `{` starts an arrow function: `x =>`,
 * or a balanced `( … )` with an optional return type, then `=>`.
 */
function startsWithArrow(rest: string): boolean {
  const start = ARROW_START_PATTERN.exec(rest)
  if (start === null) return false
  if (!start[0].endsWith('(')) return true
  let depth = 1
  let cursor = start[0].length
  while (cursor < rest.length && depth > 0) {
    if (rest[cursor] === '(') depth++
    else if (rest[cursor] === ')') depth--
    cursor++
  }
  return depth === 0 && /^\s*(?::[^;{}=]*)?=>/.test(rest.slice(cursor))
}

/**
 * Names the file binds to a function: `function name`, and `const name =`
 * followed by `function` or an arrow function.
 */
function functionNames(stripped: string): Set<string> {
  const names = new Set(
    [...stripped.matchAll(FUNCTION_DECLARATION_PATTERN)].map(([, name]) => name),
  )
  for (const match of stripped.matchAll(BINDING_PATTERN)) {
    const rest = stripped.slice(match.index + match[0].length)
    if (/^(?:async\s+)?function\b/.test(rest) || startsWithArrow(rest)) {
      names.add(match[1])
    }
  }
  return names
}

/**
 * Returns true when the file passes a function as a JSX prop or child:
 * `render={renderItem}` (a function bound in this file), `render={(x) => …}`,
 * `render={function (x) { … }}`, or `<Thing>{(x) => x}</Thing>`. A function
 * cannot cross from a server component to a client component, so such a file
 * may need the directive. Functions reached through a variable, an object or
 * an import are not seen; that is why the needless-directive message asks for
 * a `react-server` render proof.
 *
 * @param stripped - Source after `stripNonCode`.
 * @returns true when a JSX prop or child is a function.
 */
function filePassesFunctionsInJsx(stripped: string): boolean {
  const functionLiteral = new RegExp(
    `${JSX_CONTAINER_OPEN}(?:async\\s+)?function\\b`,
  )
  if (functionLiteral.test(stripped)) return true
  for (const match of stripped.matchAll(/\{\s*/g)) {
    if (startsWithArrow(stripped.slice(match.index + match[0].length))) {
      return true
    }
  }
  const names = functionNames(stripped)
  for (const match of stripped.matchAll(
    new RegExp(`${JSX_CONTAINER_OPEN}([A-Za-z_$][\\w$]*)\\s*\\}`, 'g'),
  )) {
    if (names.has(match[1])) return true
  }
  return false
}

/**
 * Runtime imports (`import … from "x"`, `export … from "x"`, `import "x"`) at
 * the start of a line, so examples inside JSDoc blocks do not count.
 */
const IMPORT_PATTERN =
  /^(?:import|export)\s+(type\s+)?(?:[\w$*{}\s,]+?\s+from\s+)?['"]([^'"]+)['"]/gm

/**
 * Packages a component may import and still render on the server: `react`
 * itself, and `lucide-react`, whose icon modules carry their own directive.
 */
const SERVER_SAFE_PACKAGES = new Set(['react', 'lucide-react'])

/**
 * Files that keep the directive for a reason the reverse check cannot see.
 * Key: path relative to the package root. Value: the reason.
 */
export const KEEP_USE_CLIENT: Readonly<Record<string, string>> = {
  'src/components/atoms/selection-presence/selection-presence.tsx':
    'server-safe candidate; drop the directive in its own change with a react-server render proof (#989)',
  'src/components/atoms/toast/toast.tsx':
    'server-safe candidate; drop the directive in its own change with a react-server render proof (#989)',
  'src/components/molecules/annotation/annotation.tsx':
    'server-safe candidate; drop the directive in its own change with a Next client-JS proof (#989)',
}

/**
 * Returns true when the file shows any sign that it needs the client: a hook
 * call, a client-only API, an event-handler prop (forwarded ones too),
 * `lazy`, `createContext`, `use()`, a class component, a function passed as
 * a JSX prop or child, or a runtime import from a package other than `react` and
 * `lucide-react` (a third-party module this check cannot vet).
 *
 * @param source - The file's source text.
 * @returns false when the file could render as a server component.
 */
export function fileNeedsClient(source: string): boolean {
  if (fileUsesHooks(source) || fileUsesClientOnlyApis(source)) return true
  const stripped = stripNonCode(source)
  if (
    CLIENT_SIGNAL_PATTERNS.some((pattern) => pattern.test(stripped)) ||
    filePassesFunctionsInJsx(stripped)
  ) {
    return true
  }
  for (const [, typeOnly, specifier] of source.matchAll(IMPORT_PATTERN)) {
    if (typeOnly || specifier === undefined || specifier.startsWith('.')) {
      continue
    }
    if (!SERVER_SAFE_PACKAGES.has(specifier)) return true
  }
  return false
}

function main(): void {
  const files = [
    ...collectTsxFiles(COMPONENTS_DIR),
    ...collectTsxFiles(ADAPTERS_DIR),
    ...ADAPTER_FILES,
  ]
  const missing: string[] = []
  const needless: string[] = []

  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    const path = relative(PACKAGE_ROOT, file)
    const hasDirective = hasUseClientDirective(source)
    if (fileUsesHooks(source) || fileUsesClientOnlyApis(source)) {
      if (!hasDirective) missing.push(path)
      continue
    }
    if (hasDirective && !fileNeedsClient(source) && !(path in KEEP_USE_CLIENT)) {
      needless.push(path)
    }
  }

  if (needless.length > 0) {
    console.error(
      `Possibly needless "use client" directive in ${needless.length} component(s) that call no hook, wire no event handler, read no browser global, pass no function as a JSX prop or child that this check can see, and import only react, lucide-react and local modules:\n`,
    )
    for (const path of needless) {
      console.error(`  - ${path}`)
    }
    console.error(
      '\nThis check reads text, not types: it cannot see a function that reaches a client component through a variable, an object or an import, and React cannot pass a function from a server component to a client component. Do not just delete the `"use client";` line (issue #989). First get a react-server render proof: remove the line, rebuild the package (`pnpm -F @vllnt/ui build`, or the check reads the old dist), add a temporary page to scripts/client-js-fixture that renders the component from a server page with realistic props, run `pnpm -F @vllnt/ui check:client-js` (the Next build fails if a function reaches a client component), then delete the page. Rendering it under `node --conditions=react-server` (the #994 proof) catches hooks and context only. If it needs the client, add its path to KEEP_USE_CLIENT in scripts/check-use-client.ts with the reason.',
    )
  }

  if (missing.length > 0) {
    console.error(
      `Missing "use client" directive in ${missing.length} component(s) that use hooks, event handlers or browser globals:\n`,
    )
    for (const path of missing) {
      console.error(`  - ${path}`)
    }
    console.error(
      '\nAdd `"use client";` as the first line of each file. See issue #137.',
    )
  }

  const kept = new Set(
    files.flatMap((file) => {
      const source = readFileSync(file, 'utf8')
      return hasUseClientDirective(source) && !fileNeedsClient(source)
        ? [relative(PACKAGE_ROOT, file)]
        : []
    }),
  )
  const stale = Object.keys(KEEP_USE_CLIENT).filter((path) => !kept.has(path))
  if (stale.length > 0) {
    console.error(
      `\nStale KEEP_USE_CLIENT entr${stale.length === 1 ? 'y' : 'ies'} (the file is gone, has no directive, or now shows a client need):\n`,
    )
    for (const path of stale) {
      console.error(`  - ${path}`)
    }
    console.error('\nRemove each path from KEEP_USE_CLIENT in scripts/check-use-client.ts.')
  }

  if (missing.length > 0 || needless.length > 0 || stale.length > 0) {
    process.exit(1)
  }

  console.log(
    `OK: ${files.length} component file(s); every one with hooks, handlers or browser globals declares "use client", and none declares it without a client need.`,
  )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main()
}
