import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { GET, POST } from '../src/route'
import { applyTweakPatch, parseTweakPatch, readTweaks } from '../src/tweaks-file'
import { useAppRoot } from './helpers'

describe('tweaks.json', () => {
  const app = useAppRoot()
  const file = () => path.join(app.root(), 'tweaks.json')

  it('merges a patch and writes sorted keys', async () => {
    await applyTweakPatch({ set: { 'invoice-totals.row-gap': 8 } })
    await applyTweakPatch({ set: { 'invoice-totals.layout': 'cards' } })
    expect(await readFile(file(), 'utf8')).toBe(
      '{\n  "invoice-totals.layout": "cards",\n  "invoice-totals.row-gap": 8\n}\n'
    )
  })

  it('serialises concurrent patches', async () => {
    await Promise.all([
      applyTweakPatch({ set: { 'a.one': 1 } }),
      applyTweakPatch({ set: { 'a.two': 2 } }),
      applyTweakPatch({ set: { 'a.three': true } }),
    ])
    expect(await readTweaks()).toEqual({ 'a.one': 1, 'a.two': 2, 'a.three': true })
  })

  it('deletes the file when the last key is unset', async () => {
    await applyTweakPatch({ set: { 'a.one': 1 } })
    await applyTweakPatch({ unset: ['a.one'] })
    await expect(stat(file())).rejects.toThrow()
  })

  it('reads a missing or broken file as empty', async () => {
    expect(await readTweaks()).toEqual({})
  })

  it('rejects bad patches', () => {
    expect(parseTweakPatch({ set: { 'no-dot': 1 } })).toBeUndefined()
    expect(parseTweakPatch({ set: { 'a.b': { nested: true } } })).toBeUndefined()
    expect(parseTweakPatch({ unset: ['a.b', 3] })).toBeUndefined()
    expect(parseTweakPatch(null)).toBeUndefined()
    expect(parseTweakPatch({ set: { 'a.b-c.d': 'x' }, unset: ['a.e'] })).toEqual({
      set: { 'a.b-c.d': 'x' },
      unset: ['a.e'],
    })
  })
})

describe('tweaks route', () => {
  useAppRoot()
  const post = (body: unknown) =>
    POST(new Request('http://x/design-kit/tweaks', { method: 'POST', body: JSON.stringify(body) }))

  it('saves a patch and returns the whole file', async () => {
    const response = await post({ set: { 'a.gap': 4 } })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ 'a.gap': 4 })
    expect(await (await GET()).json()).toEqual({ 'a.gap': 4 })
  })

  it('answers 400 to a bad body', async () => {
    expect((await post({ set: { bad: 1 } })).status).toBe(400)
  })

  it('is a 404 outside design mode', async () => {
    process.env.DESIGN_MODE = '0'
    expect((await GET()).status).toBe(404)
    expect((await post({ set: { 'a.gap': 4 } })).status).toBe(404)
  })
})
