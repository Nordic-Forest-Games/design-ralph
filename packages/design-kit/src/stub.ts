import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { isDesignMode } from './mode'
import {
  parseStubStates,
  STUB_FILE_STATES,
  STUB_ID,
  STUB_STATE_COOKIE,
  type StubFileState,
  type StubInfo,
  type StubState,
  type StubStates,
} from './stub-states'

type StubFile = Partial<Record<StubFileState, unknown>>

/** The app's `stubs/` folder. DESIGN_KIT_ROOT overrides the app root, for tests. */
export function stubsDir(): string {
  return path.join(process.env.DESIGN_KIT_ROOT ?? process.cwd(), 'stubs')
}

/**
 * Stand-in for a data function the backend doesn't have yet. Returns the `success` value of
 * `stubs/<slug>/<name>.json`, or the state the overlay forces in design mode. `error` throws an
 * Error with the state's `error` message; `loading` waits, then returns `success`.
 */
export async function stub<T>(id: string, _input?: unknown): Promise<T> {
  const file = await readStubFile(id)
  let state: StubState = (await forcedStubStates())[id] ?? 'success'
  if (state === 'loading') {
    await sleep(Number(process.env.DESIGN_KIT_LOADING_MS ?? 3000))
    state = 'success'
  }
  if (state === 'error') {
    throw new Error(errorMessage(id, file.error))
  }
  // A state's value may be null (signed out, nothing found), so test for the key, not the value.
  const value = state in file ? file[state] : file.success
  if (value === undefined) {
    throw new Error(`Stub "${id}" has no "success" value in ${relativeFile(id)}`)
  }
  return structuredClone(value) as T
}

/**
 * Stand-in for an action. Like `stub`, but the call's input is merged over the returned value,
 * so what the user typed shows up. Nothing persists.
 */
export async function stubAction<T>(id: string, input?: unknown): Promise<T> {
  const value = await stub<unknown>(id, input)
  if (isPlainObject(value) && isPlainObject(input)) {
    return { ...value, ...input } as T
  }
  return value as T
}

/** Every stub file under `stubs/`, with the states it defines. */
export async function listStubs(): Promise<StubInfo[]> {
  const dir = stubsDir()
  const slugs = await readdir(dir, { withFileTypes: true }).catch(() => [])
  const stubs: StubInfo[] = []
  for (const slug of slugs.filter((entry) => entry.isDirectory()).map((entry) => entry.name)) {
    const files = await readdir(path.join(dir, slug)).catch(() => [])
    for (const name of files.filter((file) => file.endsWith('.json')).sort()) {
      const id = `${slug}/${name.slice(0, -'.json'.length)}`
      if (!STUB_ID.test(id)) {
        continue
      }
      const file = await readStubFile(id).catch(() => ({}) as StubFile)
      stubs.push({ id, states: STUB_FILE_STATES.filter((state) => state in file) })
    }
  }
  return stubs.sort((a, b) => a.id.localeCompare(b.id))
}

/** The states the overlay forces, from its cookie. Always `{}` outside design mode. */
export async function forcedStubStates(): Promise<StubStates> {
  if (!isDesignMode()) {
    return {}
  }
  try {
    const { cookies } = await import('next/headers')
    return parseStubStates((await cookies()).get(STUB_STATE_COOKIE)?.value)
  } catch {
    // Outside a request (build, tests): nothing is forced.
    return {}
  }
}

async function readStubFile(id: string): Promise<StubFile> {
  if (!STUB_ID.test(id)) {
    throw new Error(`Stub id "${id}" must look like "<slug>/<name>", both kebab-case`)
  }
  let text: string
  try {
    text = await readFile(path.join(stubsDir(), `${id}.json`), 'utf8')
  } catch {
    throw new Error(`Stub "${id}" has no file at ${relativeFile(id)}`)
  }
  const parsed: unknown = JSON.parse(text)
  if (!isPlainObject(parsed)) {
    throw new Error(`${relativeFile(id)} must hold an object with one value per state`)
  }
  return parsed as StubFile
}

function errorMessage(id: string, value: unknown): string {
  if (isPlainObject(value) && typeof value.error === 'string') {
    return value.error
  }
  if (typeof value === 'string') {
    return value
  }
  return `Stub "${id}" is in its error state`
}

function relativeFile(id: string): string {
  return `stubs/${id}.json`
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
