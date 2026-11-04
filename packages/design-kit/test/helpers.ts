import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach } from 'vitest'

/** A throwaway app root per test, set as DESIGN_KIT_ROOT, with design mode on. */
export function useAppRoot(): {
  root: () => string
  writeStub: (id: string, body: unknown) => Promise<void>
} {
  let root = ''
  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'design-kit-'))
    process.env.DESIGN_KIT_ROOT = root
    process.env.DESIGN_MODE = '1'
  })
  afterEach(async () => {
    delete process.env.DESIGN_KIT_ROOT
    delete process.env.DESIGN_MODE
    await rm(root, { recursive: true, force: true })
  })
  return {
    root: () => root,
    writeStub: async (id, body) => {
      const file = path.join(root, 'stubs', `${id}.json`)
      await mkdir(path.dirname(file), { recursive: true })
      await writeFile(file, typeof body === 'string' ? body : JSON.stringify(body))
    },
  }
}
