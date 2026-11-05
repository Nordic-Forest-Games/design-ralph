import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

/**
 * The JSX half of the text edit route. Each function finds exactly one span of text in the source
 * or says why it can't; it never picks between two. `@babel/parser` is loaded on first use, so a
 * production server, where the route is a 404, never loads it.
 */

interface Loc {
  line: number
  column: number
}

export interface Node {
  type: string
  start: number
  end: number
  loc: { start: Loc; end: Loc }
  [key: string]: unknown
}

/** A text to write into a file: replace `start`..`end` of `text` with `insert`. */
export interface Splice {
  file: string
  text: string
  start: number
  end: number
  insert: string
}

type Found = { ok: true; splice: Splice; kind: 'jsx' | 'call-site' } | { ok: false; reason: string }

/** Whitespace runs as one space, trimmed: how the page shows JSX text. */
export function normalize(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

let parser: typeof import('@babel/parser') | undefined

async function parse(text: string): Promise<Node> {
  parser ??= await import('@babel/parser')
  const ast = parser.parse(text, { sourceType: 'module', plugins: ['jsx', 'typescript'] })
  return ast.program as unknown as Node
}

/** Every node under `node`, each with its ancestors, nearest last. */
function* walk(node: unknown, ancestors: Node[] = []): Generator<[Node, Node[]]> {
  if (!node || typeof node !== 'object') {
    return
  }
  if (Array.isArray(node)) {
    for (const child of node) {
      yield* walk(child, ancestors)
    }
    return
  }
  const current = node as Node
  if (typeof current.type !== 'string') {
    return
  }
  yield [current, ancestors]
  const below = [...ancestors, current]
  for (const [key, value] of Object.entries(current)) {
    if (key !== 'loc' && key !== 'extra' && value && typeof value === 'object') {
      yield* walk(value, below)
    }
  }
}

function children(element: Node): Node[] {
  return (element.children as Node[] | undefined) ?? []
}

function opening(element: Node): Node {
  return element.openingElement as Node
}

function attributes(element: Node): Node[] {
  return (opening(element).attributes as Node[] | undefined) ?? []
}

function jsxName(element: Node): string {
  const name = opening(element).name as Node
  return name.type === 'JSXIdentifier' ? (name.name as string) : ''
}

/** The direct text children of `element` that show as `before`. */
function textChildren(element: Node, before: string, source: string): Node[] {
  return children(element).filter(
    (child) =>
      child.type === 'JSXText' && normalize(source.slice(child.start, child.end)) === before
  )
}

/** The splice that turns the text in a JSXText node into `after`, keeping its outer whitespace. */
function textSplice(file: string, source: string, node: Node, after: string): Found {
  const raw = source.slice(node.start, node.end)
  if (/&[#\w]+;/.test(raw)) {
    return { ok: false, reason: 'the text has an HTML entity in the source' }
  }
  const lead = raw.length - raw.trimStart().length
  const trail = raw.length - raw.trimEnd().length
  return {
    ok: true,
    kind: 'jsx',
    splice: {
      file,
      text: source,
      start: node.start + lead,
      end: node.end - trail,
      insert: after,
    },
  }
}

/** Whether `after` can go into JSX text as it is. */
export function jsxTextProblem(after: string): string | undefined {
  if (/[{}<>]/.test(after) || /&[#\w]+;/.test(after)) {
    return 'the new text has {, }, <, > or an HTML entity, which JSX would read as code'
  }
  if (/\n/.test(after)) {
    return 'the new text has a line break'
  }
  return undefined
}

/** `file:line` or `file:line:col`. */
export function parseSrc(src: string): { rel: string; line: number; col?: number } | undefined {
  const match = /^(.+?):(\d+)(?::(\d+))?$/.exec(src)
  if (!match) {
    return undefined
  }
  const [, rel, line, col] = match
  return {
    rel: rel as string,
    line: Number(line),
    col: col === undefined ? undefined : Number(col),
  }
}

/** The JSX elements a stamp points at: those that start on its line (and column, when it has one). */
function stamped(program: Node, line: number, col?: number): Node[] {
  return [...walk(program)]
    .map(([node]) => node)
    .filter(
      (node) =>
        node.type === 'JSXElement' &&
        node.loc.start.line === line &&
        (col === undefined || node.loc.start.column === col || node.loc.start.column === col - 1)
    )
}

export interface StampSite {
  file: string
  rel: string
  source: string
  program: Node
  elements: Node[]
}

/** Reads and parses the file a stamp points at. `file` must already be checked to be in the app. */
export async function readStamp(
  file: string,
  rel: string,
  line: number,
  col?: number
): Promise<StampSite> {
  const source = await readFile(file, 'utf8')
  const program = await parse(source)
  return { file, rel, source, program, elements: stamped(program, line, col) }
}

/** 5a: literal JSX text right inside the stamped element. */
export function literalText(site: StampSite, before: string, after: string): Found {
  if (site.elements.length === 0) {
    return { ok: false, reason: 'no JSX element starts at the stamp' }
  }
  const texts = site.elements.flatMap((element) => textChildren(element, before, site.source))
  if (texts.length !== 1) {
    return { ok: false, reason: `${texts.length} direct text children show the text` }
  }
  return textSplice(site.file, site.source, texts[0] as Node, after)
}

/**
 * The component a node sits in: the nearest function whose name is a component's. Callbacks
 * inside it (`items.map((item) => …)`) are looked through.
 */
function componentOf(ancestors: Node[]): string | undefined {
  for (let i = ancestors.length - 1; i >= 0; i--) {
    const node = ancestors[i] as Node
    if (
      !['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(node.type)
    ) {
      continue
    }
    const id = node.id as Node | null | undefined
    const name = (id?.name as string | undefined) ?? declaratorName(ancestors[i - 1])
    if (name && /^[A-Z]/.test(name)) {
      return name
    }
  }
  return undefined
}

function declaratorName(node: Node | undefined): string | undefined {
  if (node?.type !== 'VariableDeclarator') {
    return undefined
  }
  const id = node.id as Node
  return id.type === 'Identifier' ? (id.name as string) : undefined
}

function functionOf(ancestors: Node[]): Node | undefined {
  return ancestors.findLast((node) =>
    ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(node.type)
  )
}

/**
 * The props the stamped element shows as text: `children` for `{children}` or a bare `{...props}`
 * spread with no children of its own, and `label` for `{label}` when `label` is one of the
 * component's destructured props.
 */
function textProps(element: Node, fn: Node | undefined): string[] {
  const params = (fn?.params as Node[] | undefined) ?? []
  const pattern = params[0]?.type === 'ObjectPattern' ? params[0] : undefined
  const destructured = new Set(
    ((pattern?.properties as Node[] | undefined) ?? [])
      .filter((p) => p.type === 'ObjectProperty' && (p.key as Node).type === 'Identifier')
      .map((p) => (p.key as Node).name as string)
  )
  const shown = children(element).filter(
    (child) => !(child.type === 'JSXText' && normalize(String(child.value)) === '')
  )
  if (shown.length === 0) {
    const spreads = attributes(element).some((a) => a.type === 'JSXSpreadAttribute')
    const own = attributes(element).some(
      (a) => a.type === 'JSXAttribute' && (a.name as Node).name === 'children'
    )
    return spreads && !own ? ['children'] : []
  }
  return shown.flatMap((child) => {
    const expression = child.type === 'JSXExpressionContainer' ? (child.expression as Node) : child
    if (expression.type === 'Identifier') {
      const name = expression.name as string
      return name === 'children' || destructured.has(name) ? [name] : []
    }
    if (
      expression.type === 'MemberExpression' &&
      (expression.property as Node).type === 'Identifier' &&
      (expression.property as Node).name === 'children'
    ) {
      return ['children']
    }
    return []
  })
}

/** Files under `dir` that JSX can be in. */
async function* sourceFiles(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && !entry.name.startsWith('.')) {
        yield* sourceFiles(file)
      }
    } else if (/\.(tsx|jsx)$/.test(entry.name)) {
      yield file
    }
  }
}

/** Whether `program` imports `name` from a module that can be the file `target` (or its folder's index). */
function importsFrom(program: Node, name: string, target: string): boolean {
  const base = path.basename(target).replace(/\.[^.]+$/, '')
  const folder = path.basename(path.dirname(target))
  return ((program.body as Node[]) ?? []).some((statement) => {
    if (statement.type !== 'ImportDeclaration') {
      return false
    }
    const from = String((statement.source as Node).value)
    const last = from.split('/').pop()
    const named = ((statement.specifiers as Node[]) ?? []).some(
      (s) => (s.local as Node).name === name
    )
    return named && (last === base || last === folder)
  })
}

/** Lines of the stamps in `near` that are in `rel`. */
function nearLines(near: string[], rel: string): Set<number> {
  return new Set(
    near.flatMap((src) => {
      const parsed = parseSrc(src)
      return parsed && parsed.rel === rel ? [parsed.line] : []
    })
  )
}

/**
 * 5b: text passed into the stamped component at its call site, as in `<Button>Send</Button>` or
 * `<Placeholder label="Filters" />`. The call site must be in the component `owner`, and exactly
 * one there may show the text; the stamped ancestors in `near` tell two such call sites apart.
 */
export async function callSiteText(
  site: StampSite,
  before: string,
  after: string,
  options: { owner?: string; near?: string[]; srcDir: string; relOf: (file: string) => string }
): Promise<Found> {
  const element = site.elements.length === 1 ? site.elements[0] : undefined
  if (!element) {
    return { ok: false, reason: `${site.elements.length} JSX elements start at the stamp` }
  }
  const ancestors = [...walk(site.program)].find(([node]) => node === element)?.[1] ?? []
  const component = componentOf(ancestors)
  const props = textProps(element, functionOf(ancestors))
  if (!component || props.length === 0) {
    return { ok: false, reason: 'the stamped element shows no prop as its text' }
  }
  if (!options.owner) {
    return { ok: false, reason: `no owner to find <${component}> in` }
  }
  const candidates: { found: Found; within: Node[]; rel: string; attribute?: boolean }[] = []
  for await (const file of sourceFiles(options.srcDir)) {
    const source = file === site.file ? site.source : await readFile(file, 'utf8')
    if (!source.includes(`<${component}`) || !source.includes(before.split(' ')[0] as string)) {
      continue
    }
    const program = file === site.file ? site.program : await parse(source).catch(() => undefined)
    if (!program) {
      continue
    }
    const local = file === site.file
    if (!local && !importsFrom(program, component, site.file)) {
      continue
    }
    for (const [node, above] of walk(program)) {
      if (node.type !== 'JSXElement' || jsxName(node) !== component) {
        continue
      }
      if (componentOf(above) !== options.owner) {
        continue
      }
      const within = above.filter((a) => a.type === 'JSXElement')
      const rel = options.relOf(file)
      if (props.includes('children')) {
        for (const text of textChildren(node, before, source)) {
          candidates.push({ found: textSplice(file, source, text, after), within, rel })
        }
      }
      for (const attribute of attributes(node)) {
        const value = props
          .filter((prop) => prop !== 'children')
          .map((prop) => attributeString(attribute, prop, source))
          .find(Boolean)
        if (value && normalize(value.text) === before) {
          candidates.push({
            within,
            rel,
            attribute: true,
            found: {
              ok: true,
              kind: 'call-site',
              splice: { file, text: source, start: value.start, end: value.end, insert: after },
            },
          })
        }
      }
    }
  }
  let chosen = candidates
  if (chosen.length > 1 && options.near?.length) {
    // The picked call site is the one whose JSX parent is the picked element's nearest stamped
    // ancestor: the deepest match wins, and two equally deep ones are still refused.
    const depth = (c: (typeof candidates)[number]) => {
      const lines = nearLines(options.near ?? [], c.rel)
      return c.within.findLastIndex((a) => lines.has(a.loc.start.line))
    }
    const best = Math.max(...chosen.map(depth))
    chosen = best < 0 ? chosen : chosen.filter((c) => depth(c) === best)
  }
  if (chosen.length !== 1) {
    return {
      ok: false,
      reason: `${chosen.length} <${component}> call sites in ${options.owner} show the text`,
    }
  }
  const { found, attribute } = chosen[0] as (typeof candidates)[number]
  if (found.ok && attribute && /["'\n]/.test(after)) {
    return { ok: false, reason: 'the new text has a quote or a line break' }
  }
  return found.ok ? { ...found, kind: 'call-site' } : found
}

/** The string inside `prop="…"` or `prop={'…'}`, with where it sits in the source. */
function attributeString(
  attribute: Node,
  prop: string,
  source: string
): { text: string; start: number; end: number } | undefined {
  if (attribute.type !== 'JSXAttribute' || (attribute.name as Node).name !== prop) {
    return undefined
  }
  let value = attribute.value as Node | null
  if (value?.type === 'JSXExpressionContainer') {
    value = value.expression as Node
  }
  if (value?.type !== 'StringLiteral') {
    return undefined
  }
  const raw = source.slice(value.start + 1, value.end - 1)
  return raw === value.value ? { text: raw, start: value.start + 1, end: value.end - 1 } : undefined
}
