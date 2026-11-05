import { mkdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { POST } from '../src/ghost-route'
import { useAppRoot } from './helpers'

describe('ghost route', () => {
  const app = useAppRoot()
  const log = (feature: string) =>
    path.join(app.root(), 'docs', 'features', feature, 'design-log.md')
  const post = (body: unknown) =>
    POST(
      new Request('http://x/design-kit/ghost', {
        method: 'POST',
        body: typeof body === 'string' ? body : JSON.stringify(body),
      })
    )

  beforeEach(async () => {
    for (const feature of ['body-feature', 'env-feature']) {
      await mkdir(path.dirname(log(feature)), { recursive: true })
    }
  })

  afterEach(() => {
    delete process.env.DESIGN_KIT_FEATURE
  })

  it("appends one line per answer to the body feature's design log", async () => {
    const accepted = await post({
      id: 'empty-state',
      label: 'Empty  state\n',
      action: 'accept',
      feature: 'body-feature',
    })
    expect(accepted.status).toBe(200)
    await post({ id: 'retry', label: 'Retry', action: 'dismiss', feature: 'body-feature' })
    expect(await readFile(log('body-feature'), 'utf8')).toBe(
      '- [ghost-accepted] empty-state: Empty state ← "user accepted the ghost"\n' +
        '- [ghost-rejected] retry: Retry ← "user dismissed the ghost"\n'
    )
  })

  it('takes the feature from DESIGN_KIT_FEATURE over the body', async () => {
    process.env.DESIGN_KIT_FEATURE = 'env-feature'
    const response = await post({
      id: 'empty-state',
      label: 'Empty state',
      action: 'accept',
      feature: 'body-feature',
    })
    expect(await response.json()).toMatchObject({ ok: true, feature: 'env-feature' })
    expect(await readFile(log('env-feature'), 'utf8')).toContain('[ghost-accepted] empty-state')
    await expect(stat(log('body-feature'))).rejects.toThrow()
  })

  it('needs no feature in the body when DESIGN_KIT_FEATURE is set', async () => {
    process.env.DESIGN_KIT_FEATURE = 'env-feature'
    expect((await post({ id: 'a', label: 'A', action: 'dismiss' })).status).toBe(200)
  })

  it('answers 400 to a bad body', async () => {
    const good = { id: 'a', label: 'A', action: 'accept', feature: 'body-feature' }
    expect((await post('not json')).status).toBe(400)
    expect((await post({ ...good, id: '' })).status).toBe(400)
    expect((await post({ ...good, action: 'maybe' })).status).toBe(400)
    expect((await post({ ...good, feature: undefined })).status).toBe(400)
    expect((await post({ ...good, feature: '../escape' })).status).toBe(400)
    await expect(stat(log('body-feature'))).rejects.toThrow()
  })

  it('is a 404 for a feature with no folder', async () => {
    const response = await post({ id: 'a', label: 'A', action: 'accept', feature: 'nope' })
    expect(response.status).toBe(404)
  })

  it('is a 404 outside design mode', async () => {
    process.env.DESIGN_MODE = '0'
    const response = await post({ id: 'a', label: 'A', action: 'accept', feature: 'body-feature' })
    expect(response.status).toBe(404)
    await expect(stat(log('body-feature'))).rejects.toThrow()
  })
})
