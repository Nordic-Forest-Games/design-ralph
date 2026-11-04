import { readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { TWEAK_KEY, type TweakValues } from './tweak-spec'

export interface TweakPatch {
  set?: TweakValues
  unset?: string[]
}

/** `tweaks.json` at the app root. DESIGN_KIT_ROOT overrides the app root, for tests. */
export function tweaksFile(): string {
  return path.join(process.env.DESIGN_KIT_ROOT ?? process.cwd(), 'tweaks.json')
}

export async function readTweaks(): Promise<TweakValues> {
  try {
    const parsed: unknown = JSON.parse(await readFile(tweaksFile(), 'utf8'))
    return isTweakValues(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

let queue: Promise<unknown> = Promise.resolve()

/**
 * Merges a patch into `tweaks.json`, one write at a time. The file holds only values the user
 * changed, with sorted keys; it is deleted when nothing is left.
 */
export function applyTweakPatch(patch: TweakPatch): Promise<TweakValues> {
  const next = queue.then(async () => {
    const values = { ...(await readTweaks()), ...patch.set }
    for (const key of patch.unset ?? []) {
      delete values[key]
    }
    const sorted = Object.fromEntries(Object.entries(values).sort(([a], [b]) => a.localeCompare(b)))
    if (Object.keys(sorted).length === 0) {
      await rm(tweaksFile(), { force: true })
    } else {
      await writeFile(tweaksFile(), `${JSON.stringify(sorted, null, 2)}\n`)
    }
    return sorted
  })
  queue = next.catch(() => undefined)
  return next
}

export function parseTweakPatch(body: unknown): TweakPatch | undefined {
  if (typeof body !== 'object' || body === null) {
    return undefined
  }
  const { set, unset } = body as Record<string, unknown>
  if (set !== undefined && !isTweakValues(set)) {
    return undefined
  }
  if (
    unset !== undefined &&
    !(Array.isArray(unset) && unset.every((key) => typeof key === 'string' && TWEAK_KEY.test(key)))
  ) {
    return undefined
  }
  return { set: set as TweakValues | undefined, unset: unset as string[] | undefined }
}

function isTweakValues(value: unknown): value is TweakValues {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.entries(value).every(
      ([key, v]) => TWEAK_KEY.test(key) && ['number', 'boolean', 'string'].includes(typeof v)
    )
  )
}
