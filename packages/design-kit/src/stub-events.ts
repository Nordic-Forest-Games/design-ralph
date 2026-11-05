import { type FSWatcher, watch } from 'node:fs'
import path from 'node:path'
import { isDesignMode } from './mode'
import { stubsDir } from './stub'

/** An atomic write is two events, and an editor's save can be more: one refresh is enough. */
const DEBOUNCE_MS = 20
/** A comment now and then, so nothing between the page and the server drops an idle stream. */
const PING_MS = 15_000

/**
 * The stub refresh route. Mount it in the app at `STUB_EVENTS_ROUTE`, as
 * `src/app/design-kit/stub-events/route.ts` with
 * `export { GET } from '@harness/design-kit/stub-events'`. In design mode it streams a
 * server-sent event each time a `.json` under `stubs/` changes, and `<StubRefresh />` re-renders
 * the page's server components with the new data. Outside design mode it is a 404.
 */
export async function GET(request: Request): Promise<Response> {
  if (!isDesignMode()) {
    return new Response('Not found', { status: 404 })
  }
  const encoder = new TextEncoder()
  let stop = () => {}
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (text: string) => {
        try {
          controller.enqueue(encoder.encode(text))
        } catch {
          // Closed: the page went away.
        }
      }
      let timer: ReturnType<typeof setTimeout> | undefined
      const unwatch = watchStubs((file) => {
        clearTimeout(timer)
        timer = setTimeout(() => send(`data: ${JSON.stringify({ file })}\n\n`), DEBOUNCE_MS)
      })
      const ping = setInterval(() => send(': ping\n\n'), PING_MS)
      let stopped = false
      stop = () => {
        if (stopped) {
          return
        }
        stopped = true
        unwatch()
        clearInterval(ping)
        clearTimeout(timer)
        try {
          controller.close()
        } catch {
          // Already cancelled by the reader.
        }
      }
      request.signal.addEventListener('abort', stop, { once: true })
      if (request.signal.aborted) {
        stop()
        return
      }
      send(': connected\n\n')
    },
    cancel() {
      stop()
    },
  })
  return new Response(stream, {
    headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform' },
  })
}

/**
 * Calls `onChange` with the path, from the app root, of each `.json` that changes under `stubs/`.
 * It also watches the app root, so a `stubs/` folder that is missing now, or removed and made
 * again, is picked up when it appears. Returns a function that closes every watcher.
 */
function watchStubs(onChange: (file: string) => void): () => void {
  const dir = stubsDir()
  let stubs: FSWatcher | undefined
  const watchDir = () => {
    stubs?.close()
    stubs = tryWatch(dir, true, (file) => {
      if (file.endsWith('.json')) {
        onChange(path.join('stubs', file))
      }
    })
  }
  const root = tryWatch(path.dirname(dir), false, (name) => {
    if (name === 'stubs') {
      watchDir()
      onChange(name)
    }
  })
  watchDir()
  return () => {
    root?.close()
    stubs?.close()
  }
}

/** A watcher on `dir`, or nothing when there is no such folder. It never throws or emits an error. */
function tryWatch(
  dir: string,
  recursive: boolean,
  onEvent: (name: string) => void
): FSWatcher | undefined {
  try {
    const watcher = watch(dir, { recursive }, (_event, name) => {
      if (name) {
        onEvent(name)
      }
    })
    watcher.on('error', () => watcher.close())
    return watcher
  } catch {
    return undefined
  }
}
