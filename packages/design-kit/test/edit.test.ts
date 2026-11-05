import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { editText, editToken, POST, POST_TOKEN } from '../src/edit'
import { useAppRoot } from './helpers'

const BUTTON = `export function Button({ variant = 'secondary', ...props }: { variant?: string }) {
  return <button className={variant} {...props} />
}
`

const PLACEHOLDER = `export function Placeholder({ label, children }: { label: string; children?: unknown }) {
  return (
    <div>
      {label}
      {children}
    </div>
  )
}
`

const COMPOSER = `import { Button } from '@/components/ui'

export function Composer({ busy }: { busy: boolean }) {
  return (
    <form>
      <p>Ask   the agent
        anything</p>
      {busy ? <Button>Stop</Button> : <Button variant="primary">Send</Button>}
    </form>
  )
}
`

const TOKENS = `:root {
  color-scheme: light dark;
  --space-2: 2px;
  --color-accent: light-dark(oklch(52% 0.17 258), oklch(68% 0.15 258));
}

[data-fidelity='sketch'] {
  --color-accent: oklch(60% 0 0);
}
`

describe('text edits', () => {
  const app = useAppRoot()

  async function write(rel: string, text: string) {
    const file = path.join(app.root(), rel)
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, text)
  }
  const read = (rel: string) => readFile(path.join(app.root(), rel), 'utf8')

  async function setUp() {
    await write('src/components/ui/button.tsx', BUTTON)
    await write('src/components/ui/placeholder.tsx', PLACEHOLDER)
    await write('src/app/composer.tsx', COMPOSER)
  }

  it('edits literal JSX text at the stamp, keeping its whitespace', async () => {
    await setUp()
    const result = await editText({
      src: 'src/app/composer.tsx:6',
      before: 'Ask the agent anything',
      after: 'Ask anything',
    })
    expect(result).toEqual({ ok: true, file: 'src/app/composer.tsx', kind: 'jsx' })
    expect(await read('src/app/composer.tsx')).toBe(
      COMPOSER.replace('Ask   the agent\n        anything', 'Ask anything')
    )
  })

  it('edits text passed as children at the call site in the owner', async () => {
    await setUp()
    const result = await editText({
      src: 'src/components/ui/button.tsx:2',
      before: 'Send',
      after: 'Send now',
      owner: 'Composer',
    })
    expect(result).toEqual({ ok: true, file: 'src/app/composer.tsx', kind: 'call-site' })
    expect(await read('src/app/composer.tsx')).toBe(COMPOSER.replace('>Send<', '>Send now<'))
  })

  it('edits a string prop at the call site', async () => {
    await setUp()
    await write(
      'src/app/page.tsx',
      `import { Placeholder } from '@/components/ui/placeholder'\n\nexport default function Page() {\n  return <Placeholder label="Filters" />\n}\n`
    )
    const result = await editText({
      src: 'src/components/ui/placeholder.tsx:3',
      before: 'Filters',
      after: 'Filter by stage',
      owner: 'Page',
    })
    expect(result).toMatchObject({ ok: true, file: 'src/app/page.tsx' })
    expect(await read('src/app/page.tsx')).toContain('<Placeholder label="Filter by stage" />')
  })

  it('refuses prop text without an owner, or with two equal call sites', async () => {
    await setUp()
    const noOwner = await editText({
      src: 'src/components/ui/button.tsx:2',
      before: 'Send',
      after: 'Go',
    })
    expect(noOwner).toMatchObject({ ok: false, reason: expect.stringContaining('no owner') })
    await write(
      'src/app/twice.tsx',
      `import { Button } from '@/components/ui'\n\nexport function Twice({ a }: { a: boolean }) {\n  return a ? (\n    <section>\n      <Button>Save</Button>\n    </section>\n  ) : (\n    <aside>\n      <Button>Save</Button>\n    </aside>\n  )\n}\n`
    )
    const twice = { src: 'src/components/ui/button.tsx:2', before: 'Save', after: 'Keep' }
    expect(await editText({ ...twice, owner: 'Twice' })).toMatchObject({
      ok: false,
      reason: expect.stringContaining('2 <Button> call sites'),
    })
    // The stamped ancestor says which of the two the picked button is.
    expect(await editText({ ...twice, owner: 'Twice', near: ['src/app/twice.tsx:9'] })).toEqual({
      ok: true,
      file: 'src/app/twice.tsx',
      kind: 'call-site',
    })
    expect(await read('src/app/twice.tsx')).toMatch(/<section>\s+<Button>Save<\/Button>/)
    expect(await read('src/app/twice.tsx')).toMatch(/<aside>\s+<Button>Keep<\/Button>/)
  })

  it('falls back to a stub string that occurs exactly once', async () => {
    await setUp()
    await app.writeStub('chat/get-session', { success: { name: 'Maja' }, empty: { name: 'Ola' } })
    const result = await editText({
      src: 'src/app/composer.tsx:5',
      before: 'Maja',
      after: 'Maja L',
    })
    expect(result).toEqual({ ok: true, file: 'stubs/chat/get-session.json', kind: 'stub' })
    expect(JSON.parse(await read('stubs/chat/get-session.json')).success.name).toBe('Maja L')
  })

  it('refuses a stub string that occurs twice, and writes nothing', async () => {
    await setUp()
    const stub = { success: { name: 'Maja' }, partial: { name: 'Maja' } }
    await app.writeStub('chat/get-session', stub)
    const result = await editText({ src: 'src/app/composer.tsx:5', before: 'Maja', after: 'X' })
    expect(result).toMatchObject({ ok: false, reason: expect.stringContaining('2 times') })
    expect(JSON.parse(await read('stubs/chat/get-session.json'))).toEqual(stub)
  })

  it('refuses new text JSX would read as code, and stamps outside the app', async () => {
    await setUp()
    const code = await editText({
      src: 'src/app/composer.tsx:6',
      before: 'Ask the agent anything',
      after: 'Ask {anything}',
    })
    expect(code).toMatchObject({ ok: false, reason: expect.stringContaining('read as code') })
    expect(await read('src/app/composer.tsx')).toBe(COMPOSER)
    const outside = await editText({ src: '../elsewhere.tsx:1', before: 'a', after: 'b' })
    expect(outside).toMatchObject({ ok: false, reason: expect.stringContaining('no source file') })
  })

  it('answers 409 with the reason, 400 for a bad body, and 404 outside design mode', async () => {
    await setUp()
    const post = (body: unknown) =>
      POST(new Request('http://x/design-kit/edit', { method: 'POST', body: JSON.stringify(body) }))
    const refused = await post({ src: 'src/app/composer.tsx:6', before: 'Nope', after: 'Yes' })
    expect(refused.status).toBe(409)
    expect(await refused.json()).toMatchObject({ ok: false, reason: expect.any(String) })
    expect((await post({ src: 1 })).status).toBe(400)
    process.env.DESIGN_MODE = '0'
    expect((await post({ src: 'src/app/composer.tsx:6', before: 'a', after: 'b' })).status).toBe(
      404
    )
  })
})

describe('token edits', () => {
  const app = useAppRoot()
  const tokens = () => path.join(app.root(), 'src/styles/tokens.css')
  async function setUp() {
    await mkdir(path.dirname(tokens()), { recursive: true })
    await writeFile(tokens(), TOKENS)
  }

  it('replaces the one :root declaration, and leaves the sketch theme alone', async () => {
    await setUp()
    expect(await editToken({ name: '--color-accent', value: 'oklch(60% 0.2 30)' })).toEqual({
      ok: true,
      file: 'src/styles/tokens.css',
      kind: 'token',
    })
    expect(await readFile(tokens(), 'utf8')).toBe(
      TOKENS.replace('light-dark(oklch(52% 0.17 258), oklch(68% 0.15 258))', 'oklch(60% 0.2 30)')
    )
  })

  it('writes the value, not into the name, when the value is in the name', async () => {
    await setUp()
    await editToken({ name: 'space-2', value: '4px' })
    expect(await readFile(tokens(), 'utf8')).toContain('--space-2: 4px;')
  })

  it('refuses a token that is not on :root, and a value that is not one value', async () => {
    await setUp()
    expect(await editToken({ name: 'no-such', value: '1px' })).toMatchObject({ ok: false })
    expect(await editToken({ name: 'space-2', value: '1px; color: red' })).toMatchObject({
      ok: false,
    })
    expect(await editToken({ name: 'space-2', value: 'calc(1px' })).toMatchObject({ ok: false })
    expect(await readFile(tokens(), 'utf8')).toBe(TOKENS)
  })

  it('answers 409 when refused and 404 outside design mode', async () => {
    await setUp()
    const post = (body: unknown) =>
      POST_TOKEN(
        new Request('http://x/design-kit/token', { method: 'POST', body: JSON.stringify(body) })
      )
    expect((await post({ name: 'no-such', value: '1px' })).status).toBe(409)
    expect((await post({ name: 'space-2', value: '3px' })).status).toBe(200)
    process.env.DESIGN_MODE = '0'
    expect((await post({ name: 'space-2', value: '5px' })).status).toBe(404)
  })
})
