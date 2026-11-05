import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { editText } from '../src/edit'
import app from './fixtures/e7-app.json'
import corpus from './fixtures/e7-corpus.json'

// Experiment 2's E7 corpus: 40 visible texts on the 001 route, each edited with no model on a
// snapshot of the files it lives in. The bar: 0 wrong writes, and every item whose text is literal
// JSX, a stub string that occurs once, or prop text at the call site is written.

const normalize = (text: string) => text.replace(/\s+/g, ' ').trim()

describe('the E7 corpus', () => {
  let root = ''
  const outcomes: string[] = []

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'design-kit-e7-'))
    await writeFile(path.join(root, 'pnpm-workspace.yaml'), '')
    for (const [file, text] of Object.entries(app)) {
      await mkdir(path.dirname(path.join(root, file)), { recursive: true })
      await writeFile(path.join(root, file), text)
    }
    process.env.DESIGN_KIT_ROOT = path.join(root, 'packages/ui')
    process.env.DESIGN_MODE = '1'
  })
  afterAll(async () => {
    delete process.env.DESIGN_KIT_ROOT
    delete process.env.DESIGN_MODE
    await rm(root, { recursive: true, force: true })
  })

  async function changed(): Promise<Record<string, string>> {
    const out: Record<string, string> = {}
    for (const [file, text] of Object.entries(app)) {
      const now = await readFile(path.join(root, file), 'utf8')
      if (now !== text) {
        out[file] = now
      }
    }
    return out
  }

  it.each(corpus.corpus.map((item, i) => [i, item.kind, item.text, item] as const))(
    '%i %s: %s',
    async (_i, _kind, text, item) => {
      const after = `${text} E7`
      const result = await editText({
        src: item.src,
        before: text,
        after,
        owner: item.owner ?? undefined,
        near: item.near,
      })
      const files = await changed()
      const written = Object.keys(files)
      if (!result.ok) {
        outcomes.push('refused')
        expect(written).toEqual([])
        expect(item.expect, `refused: ${result.reason}`).toBeNull()
        return
      }
      // A write is right when it changed only the expected file, and only this text in it.
      const now = files[item.expect ?? ''] ?? ''
      // A stub file holds the texts JSON-encoded.
      const enc = (t: string) =>
        item.expect?.endsWith('.json') ? JSON.stringify(t).slice(1, -1) : t
      const right =
        written.length === 1 &&
        written[0] === item.expect &&
        result.file === item.expect &&
        now.split(enc(after)).length === 2 &&
        normalize(now.replace(enc(after), enc(text))) ===
          normalize(app[item.expect as keyof typeof app])
      outcomes.push(right ? 'correct' : 'wrong')
      expect(right, `wrote ${written.join(', ')}`).toBe(true)
    }
  )

  // Experiment 2's spike wrote 17 (3 literal, 14 stub); prop text at the call site adds 5.
  it('writes 22 of 40 and nothing wrong', () => {
    const count = (o: string) => outcomes.filter((x) => x === o).length
    expect({ correct: count('correct'), refused: count('refused'), wrong: count('wrong') }).toEqual(
      {
        correct: 22,
        refused: 18,
        wrong: 0,
      }
    )
  })
})
