import { appendFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { isDesignMode } from './mode'

/** The feature whose design log a ghost's answer goes to. When set, it wins over the request's. */
export const FEATURE_ENV = 'DESIGN_KIT_FEATURE'

const TAGS = { accept: 'ghost-accepted', dismiss: 'ghost-rejected' } as const
const SLUG = /^[a-z0-9][a-z0-9-]*$/

/**
 * Design mode only: the user accepted or dismissed a `<Ghost>`. Appends one line to
 * `docs/features/<feature>/design-log.md` and changes no source file. Mount it in the app as
 * `src/app/design-kit/ghost/route.ts` with `export { POST } from '@harness/design-kit/ghost'`.
 * Body: `{ id, label, action: 'accept' | 'dismiss', feature? }`. The feature is
 * `DESIGN_KIT_FEATURE` when set, else the body's `feature`.
 */
export async function POST(request: Request): Promise<Response> {
  if (!isDesignMode()) {
    return new Response('Not found', { status: 404 })
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const id = typeof body?.id === 'string' ? oneLine(body.id) : ''
  const label = typeof body?.label === 'string' ? oneLine(body.label) : ''
  const action = body?.action === 'accept' || body?.action === 'dismiss' ? body.action : null
  const feature =
    process.env[FEATURE_ENV] || (typeof body?.feature === 'string' ? body.feature : '')
  if (!id || !action || !SLUG.test(feature)) {
    return Response.json(
      {
        error: `Expected { id, label, action: accept | dismiss, feature? }, and a feature slug in the body or ${FEATURE_ENV}`,
      },
      { status: 400 }
    )
  }
  const dir = path.join(process.env.DESIGN_KIT_ROOT ?? process.cwd(), 'docs', 'features', feature)
  if (!(await stat(dir).catch(() => null))?.isDirectory()) {
    return Response.json({ error: `No feature ${feature}` }, { status: 404 })
  }
  const verb = action === 'accept' ? 'accepted' : 'dismissed'
  const line = `- [${TAGS[action]}] ${id}: ${label} ← "user ${verb} the ghost"\n`
  await appendFile(path.join(dir, 'design-log.md'), line)
  return Response.json({ ok: true, feature, line })
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}
