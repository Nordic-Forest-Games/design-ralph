import { type FSWatcher, watch } from 'node:fs'
import { access } from 'node:fs/promises'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../src/stub-events'
import { STUB_EVENTS_ROUTE } from '../src/stub-states'
import { useAppRoot } from './helpers'

// The real fs.watch, recorded, so a test can reach the watchers the route opened.
vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs')>()
  return { ...fs, watch: vi.fn(fs.watch) }
})

const session = { success: { user: { name: 'Maja Lindqvist' } } }

describe('stub events route', () => {
  const app = useAppRoot()
  const open: AbortController[] = []
  beforeEach(() => {
    vi.mocked(watch).mockClear()
  })
  afterEach(() => {
    for (const request of open.splice(0)) {
      request.abort()
    }
  })

  async function connect() {
    const request = new AbortController()
    open.push(request)
    const response = await GET(
      new Request(`http://x${STUB_EVENTS_ROUTE}`, { signal: request.signal })
    )
    if (!response.body) {
      throw new Error(`Expected a stream, got a ${response.status}`)
    }
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
    return {
      response,
      reader,
      abort: () => request.abort(),
      /** The next event's data. Comments (`: connected`, `: ping`) are skipped. */
      async next(): Promise<unknown> {
        for (;;) {
          const { value, done } = await reader.read()
          if (done) {
            throw new Error('The stream closed')
          }
          if (value.startsWith('data: ')) {
            return JSON.parse(value.slice('data: '.length))
          }
        }
      },
    }
  }

  it('sends an event when a stub file changes', async () => {
    await app.writeStub('auth/get-session', session)
    const events = await connect()
    expect(events.response.headers.get('content-type')).toBe('text/event-stream')
    expect(await events.reader.read()).toEqual({ done: false, value: ': connected\n\n' })
    await app.writeStub('auth/get-session', { success: null })
    expect(await events.next()).toEqual({ file: 'stubs/auth/get-session.json' })
  })

  it('waits for a missing stubs/ folder, and watches it once it appears', async () => {
    const events = await connect()
    expect(await events.reader.read()).toEqual({ done: false, value: ': connected\n\n' })
    await app.writeStub('auth/get-session', session)
    await events.next()
    await app.writeStub('auth/get-session', { success: null })
    expect(await events.next()).toEqual({ file: 'stubs/auth/get-session.json' })
  })

  it('closes the stream and every watcher when the page goes away', async () => {
    await app.writeStub('auth/get-session', session)
    const events = await connect()
    // The app root and stubs/.
    const watchers = vi.mocked(watch).mock.results.map(({ value }) => value as FSWatcher)
    expect(watchers).toHaveLength(2)
    const closes = watchers.map((watcher) => vi.spyOn(watcher, 'close'))
    events.abort()
    await events.reader.read() // `: connected`, queued before the abort
    expect(await events.reader.read()).toEqual({ done: true, value: undefined })
    for (const close of closes) {
      expect(close).toHaveBeenCalledOnce()
    }
  })

  it('is a 404 outside design mode, and watches nothing', async () => {
    process.env.DESIGN_MODE = '0'
    const response = await GET(new Request(`http://x${STUB_EVENTS_ROUTE}`))
    expect(response.status).toBe(404)
    expect(watch).not.toHaveBeenCalled()
  })

  it('is mounted at STUB_EVENTS_ROUTE in both apps', async () => {
    const repo = path.resolve(import.meta.dirname, '../../..')
    for (const app of ['packages/ui', 'templates/next-mysql']) {
      await access(path.join(repo, app, 'src/app', STUB_EVENTS_ROUTE, 'route.ts'))
    }
  })
})
