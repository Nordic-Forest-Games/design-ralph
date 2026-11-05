import { existsSync } from 'node:fs'
import { readdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import {
  callSiteText,
  jsxTextProblem,
  literalText,
  parseSrc,
  readStamp,
  type Splice,
} from './edit-jsx'
import type { EditResult, TextEdit, TokenEdit } from './edit-shared'
import { isDesignMode } from './mode'
import { stubsDir } from './stub'

/**
 * The no-model edit routes: the overlay writes a text or a token change straight into the source.
 * Each edits exactly one span or answers 409 with its reason; it never guesses. Mount them as
 * `src/app/design-kit/edit/route.ts` (`export { POST } from '@harness/design-kit/edit'`) and
 * `src/app/design-kit/token/route.ts` (`export { POST_TOKEN as POST } from '@harness/design-kit/edit'`).
 * Outside design mode both are a 404.
 */

/** The app root. DESIGN_KIT_ROOT overrides it, for tests. */
function appRoot(): string {
  return path.resolve(process.env.DESIGN_KIT_ROOT ?? process.cwd())
}

/** What `data-src` paths are relative to: the pnpm workspace around the app, or the app itself. */
function workspaceRoot(): string {
  for (let dir = appRoot(); ; dir = path.dirname(dir)) {
    if (existsSync(path.join(dir, 'pnpm-workspace.yaml'))) {
      return dir
    }
    if (path.dirname(dir) === dir) {
      return appRoot()
    }
  }
}

function inside(dir: string, file: string): boolean {
  const relative = path.relative(dir, file)
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)
}

// One edit at a time, so two quick saves never read the same old file.
let queue: Promise<unknown> = Promise.resolve()
function serial<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(task, task)
  queue = next.catch(() => undefined)
  return next
}

async function writeAtomic(file: string, text: string) {
  const tmp = path.join(path.dirname(file), `.${path.basename(file)}.dk-edit`)
  await writeFile(tmp, text)
  await rename(tmp, file)
}

async function apply(splice: Splice) {
  const current = await readFile(splice.file, 'utf8')
  if (current !== splice.text) {
    throw new Error('the file changed while it was being edited')
  }
  await writeAtomic(
    splice.file,
    splice.text.slice(0, splice.start) + splice.insert + splice.text.slice(splice.end)
  )
}

async function* jsonFiles(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      yield* jsonFiles(file)
    } else if (entry.name.endsWith('.json')) {
      yield file
    }
  }
}

function countValues(value: unknown, target: string): number {
  if (typeof value === 'string') {
    return value === target ? 1 : 0
  }
  if (value && typeof value === 'object') {
    return Object.values(value).reduce((sum: number, v) => sum + countValues(v, target), 0)
  }
  return 0
}

/** A stub string: `before` as a whole string value exactly once in all of `stubs/`. */
async function stubText(before: string, after: string): Promise<EditResult> {
  const hits: { file: string; text: string }[] = []
  let total = 0
  for await (const file of jsonFiles(stubsDir())) {
    const text = await readFile(file, 'utf8')
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      continue
    }
    const n = countValues(parsed, before)
    total += n
    if (n > 0) {
      hits.push({ file, text })
    }
  }
  if (total !== 1) {
    return { ok: false, reason: `the text is a stub value ${total} times` }
  }
  const { file, text } = hits[0] as { file: string; text: string }
  const needle = JSON.stringify(before)
  const first = text.indexOf(needle)
  if (first < 0 || text.indexOf(needle, first + 1) >= 0) {
    return { ok: false, reason: 'the stub file spells the text differently, or twice' }
  }
  const next = text.slice(0, first) + JSON.stringify(after) + text.slice(first + needle.length)
  JSON.parse(next)
  await writeAtomic(file, next)
  return { ok: true, file: path.relative(workspaceRoot(), file), kind: 'stub' }
}

/** Literal JSX text at the stamp, then text passed in at the call site, then a stub string. */
export async function editText(edit: TextEdit): Promise<EditResult> {
  const before = edit.before.replace(/\s+/g, ' ').trim()
  const after = edit.after.trim()
  if (!before || !after) {
    return { ok: false, reason: 'the old and the new text must not be empty' }
  }
  if (before === after) {
    return { ok: false, reason: 'the text is unchanged' }
  }
  const reasons: string[] = []
  const src = parseSrc(edit.src)
  const file = src && path.resolve(workspaceRoot(), src.rel)
  if (!src || !file) {
    reasons.push(`jsx: the stamp ${edit.src} isn't file:line`)
  } else if (!inside(appRoot(), file) || !/\.(tsx|jsx)$/.test(file) || !existsSync(file)) {
    reasons.push(`jsx: ${src.rel} is no source file of this app`)
  } else {
    const problem = jsxTextProblem(after)
    try {
      const site = await readStamp(file, src.rel, src.line, src.col)
      for (const [label, find] of [
        ['jsx', () => literalText(site, before, after)],
        [
          'call site',
          () =>
            callSiteText(site, before, after, {
              owner: edit.owner,
              near: edit.near,
              srcDir: path.join(appRoot(), 'src'),
              relOf: (f: string) => path.relative(workspaceRoot(), f),
            }),
        ],
      ] as const) {
        const found = await find()
        if (found.ok && problem) {
          reasons.push(`${label}: ${problem}`)
          break
        }
        if (found.ok) {
          await apply(found.splice)
          return {
            ok: true,
            file: path.relative(workspaceRoot(), found.splice.file),
            kind: found.kind,
          }
        }
        reasons.push(`${label}: ${found.reason}`)
      }
    } catch (error) {
      reasons.push(`jsx: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  const fromStub = await stubText(before, after)
  return fromStub.ok
    ? fromStub
    : { ok: false, reason: [...reasons, `stub: ${fromStub.reason}`].join('; ') }
}

/** `tokens.css`'s `:root` rules, as [start, end) of each rule's body. */
function rootBodies(css: string): [number, number][] {
  const bodies: [number, number][] = []
  const rule = /(^|[}\s;])((?::root|html)(?:\s*,\s*(?::root|html|:host))*)\s*\{/g
  for (const match of css.matchAll(rule)) {
    const start = (match.index ?? 0) + match[0].length
    const end = css.indexOf('}', start)
    if (end > start) {
      bodies.push([start, end])
    }
  }
  return bodies
}

/** A new value for one token declared on `:root` in `src/styles/tokens.css`. */
export async function editToken(edit: TokenEdit): Promise<EditResult> {
  const name = edit.name.replace(/^--/, '')
  const value = edit.value.trim()
  if (!/^[a-z0-9-]+$/i.test(name)) {
    return { ok: false, reason: 'a token name is letters, digits and dashes' }
  }
  if (!value || /[;{}\n]/.test(value) || !balanced(value)) {
    return { ok: false, reason: 'the value must be one plain CSS value' }
  }
  const file = path.join(appRoot(), 'src', 'styles', 'tokens.css')
  const css = await readFile(file, 'utf8').catch(() => undefined)
  if (css === undefined) {
    return { ok: false, reason: 'the app has no src/styles/tokens.css' }
  }
  const declaration = new RegExp(`(^|[;{\\s])(--${name}\\s*:\\s*)([^;]*?)\\s*(;|$)`, 'g')
  const found = rootBodies(css).flatMap(([start, end]) =>
    [...css.slice(start, end).matchAll(declaration)].map((m) => ({
      at: start + (m.index ?? 0) + (m[1] as string).length + (m[2] as string).length,
      length: (m[3] as string).length,
    }))
  )
  if (found.length !== 1) {
    return { ok: false, reason: `--${name} is declared on :root ${found.length} times` }
  }
  const { at, length } = found[0] as { at: number; length: number }
  await writeAtomic(file, css.slice(0, at) + value + css.slice(at + length))
  return { ok: true, file: path.relative(workspaceRoot(), file), kind: 'token' }
}

function balanced(value: string): boolean {
  let depth = 0
  for (const char of value) {
    depth += char === '(' ? 1 : char === ')' ? -1 : 0
    if (depth < 0) {
      return false
    }
  }
  return depth === 0
}

function reply(result: EditResult): Response {
  return Response.json(result, { status: result.ok ? 200 : 409 })
}

function notFound(): Response {
  return new Response('Not found', { status: 404 })
}

const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((v) => typeof v === 'string')

/** Body: `TextEdit`. */
export async function POST(request: Request): Promise<Response> {
  if (!isDesignMode()) {
    return notFound()
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const { src, before, after, owner, near } = body ?? {}
  if (
    typeof src !== 'string' ||
    typeof before !== 'string' ||
    typeof after !== 'string' ||
    (owner !== undefined && typeof owner !== 'string') ||
    (near !== undefined && !strings(near))
  ) {
    return Response.json(
      { ok: false, reason: 'Expected { src, before, after, owner?, near? }' },
      { status: 400 }
    )
  }
  return reply(await serial(() => editText({ src, before, after, owner, near })))
}

/** Body: `TokenEdit`. */
export async function POST_TOKEN(request: Request): Promise<Response> {
  if (!isDesignMode()) {
    return notFound()
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (typeof body?.name !== 'string' || typeof body.value !== 'string') {
    return Response.json({ ok: false, reason: 'Expected { name, value }' }, { status: 400 })
  }
  const { name, value } = body
  return reply(await serial(() => editToken({ name, value })))
}
