import { beforeEach, describe, expect, it, vi } from 'vitest'
import { forcedStubStates, listStubs, stub, stubAction } from '../src/stub'
import { useAppRoot } from './helpers'

let cookie: string | undefined
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => (cookie === undefined ? undefined : { value: cookie }) }),
}))

const totals = {
  success: { lines: [{ label: 'Design', amount: 1200 }], total: 1200 },
  empty: { lines: [], total: 0 },
  error: { error: "Couldn't load the invoice. Reload the page to try again." },
}

describe('stub', () => {
  const app = useAppRoot()
  beforeEach(() => {
    cookie = undefined
  })

  it('returns the success value', async () => {
    await app.writeStub('invoice-totals/get-totals', totals)
    expect(await stub('invoice-totals/get-totals', { invoiceId: '1042' })).toEqual(totals.success)
  })

  it('returns a fresh copy each call', async () => {
    await app.writeStub('invoice-totals/get-totals', totals)
    const first = await stub<{ total: number }>('invoice-totals/get-totals')
    first.total = 99
    expect(await stub('invoice-totals/get-totals')).toEqual(totals.success)
  })

  it('returns the state the overlay forces in design mode', async () => {
    await app.writeStub('invoice-totals/get-totals', totals)
    cookie = encodeURIComponent(JSON.stringify({ 'invoice-totals/get-totals': 'empty' }))
    expect(await stub('invoice-totals/get-totals')).toEqual(totals.empty)
  })

  it('ignores forced states outside design mode', async () => {
    await app.writeStub('invoice-totals/get-totals', totals)
    cookie = JSON.stringify({ 'invoice-totals/get-totals': 'empty' })
    process.env.DESIGN_MODE = '0'
    expect(await stub('invoice-totals/get-totals')).toEqual(totals.success)
  })

  it('throws the error state message', async () => {
    await app.writeStub('invoice-totals/get-totals', totals)
    cookie = JSON.stringify({ 'invoice-totals/get-totals': 'error' })
    await expect(stub('invoice-totals/get-totals')).rejects.toThrow(totals.error.error)
  })

  it('returns a null state as null', async () => {
    await app.writeStub('auth/get-session', { success: { user: { id: 'u1' } }, empty: null })
    cookie = JSON.stringify({ 'auth/get-session': 'empty' })
    expect(await stub('auth/get-session')).toBeNull()
  })

  it('falls back to success for a state the file lacks', async () => {
    await app.writeStub('invoice-totals/get-totals', totals)
    cookie = JSON.stringify({ 'invoice-totals/get-totals': 'partial' })
    expect(await stub('invoice-totals/get-totals')).toEqual(totals.success)
  })

  it('waits, then returns success, when loading is forced', async () => {
    await app.writeStub('invoice-totals/get-totals', totals)
    cookie = JSON.stringify({ 'invoice-totals/get-totals': 'loading' })
    process.env.DESIGN_KIT_LOADING_MS = '30'
    const started = Date.now()
    expect(await stub('invoice-totals/get-totals')).toEqual(totals.success)
    expect(Date.now() - started).toBeGreaterThanOrEqual(25)
    delete process.env.DESIGN_KIT_LOADING_MS
  })

  it('names the missing file', async () => {
    await expect(stub('invoice-totals/nope')).rejects.toThrow('stubs/invoice-totals/nope.json')
  })

  it('refuses an id that is not <slug>/<name>', async () => {
    await expect(stub('../secrets')).rejects.toThrow('<slug>/<name>')
    await expect(stub('Invoice/Get')).rejects.toThrow('<slug>/<name>')
  })
})

describe('stubAction', () => {
  const app = useAppRoot()
  beforeEach(() => {
    cookie = undefined
  })

  it('echoes the input over the success value', async () => {
    await app.writeStub('invoice-totals/add-line', {
      success: { id: 'line-1', label: 'x', amount: 0 },
    })
    expect(await stubAction('invoice-totals/add-line', { label: 'Hosting', amount: 200 })).toEqual({
      id: 'line-1',
      label: 'Hosting',
      amount: 200,
    })
  })

  it('returns the value as is when either side is not an object', async () => {
    await app.writeStub('invoice-totals/delete-line', { success: true })
    expect(await stubAction('invoice-totals/delete-line', { id: 'line-1' })).toBe(true)
  })
})

describe('listStubs', () => {
  const app = useAppRoot()

  it('lists every stub with the states its file defines, sorted', async () => {
    await app.writeStub('invoice-totals/get-totals', totals)
    await app.writeStub('auth/get-session', { success: {}, empty: null })
    await app.writeStub('auth/Bad_Name', { success: {} })
    expect(await listStubs()).toEqual([
      { id: 'auth/get-session', states: ['success', 'empty'] },
      { id: 'invoice-totals/get-totals', states: ['success', 'empty', 'error'] },
    ])
  })

  it('is empty when there is no stubs folder', async () => {
    expect(await listStubs()).toEqual([])
  })
})

describe('forcedStubStates', () => {
  useAppRoot()

  it('drops unknown states and malformed ids', async () => {
    cookie = JSON.stringify({ 'a/b': 'empty', 'a/c': 'weird', '../x': 'error' })
    expect(await forcedStubStates()).toEqual({ 'a/b': 'empty' })
  })

  it('survives a malformed cookie', async () => {
    cookie = '{not json'
    expect(await forcedStubStates()).toEqual({})
  })
})
