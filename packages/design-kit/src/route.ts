import { isDesignMode } from './mode'
import { applyTweakPatch, parseTweakPatch, readTweaks } from './tweaks-file'

/**
 * The tweak panel's route. Mount it in the app as `src/app/design-kit/tweaks/route.ts` with
 * `export { GET, POST } from '@harness/design-kit/route'`. Outside design mode it is a 404.
 */
export async function GET(): Promise<Response> {
  if (!isDesignMode()) {
    return notFound()
  }
  return Response.json(await readTweaks())
}

/** Body: `{ "set": { "<key>": <value> }, "unset": ["<key>"] }`. Returns the whole file. */
export async function POST(request: Request): Promise<Response> {
  if (!isDesignMode()) {
    return notFound()
  }
  const patch = parseTweakPatch(await request.json().catch(() => undefined))
  if (!patch) {
    return Response.json(
      { error: 'Expected { set?: { key: value }, unset?: [key] }' },
      { status: 400 }
    )
  }
  return Response.json(await applyTweakPatch(patch))
}

function notFound(): Response {
  return new Response('Not found', { status: 404 })
}
