// The two-chat prototype: the preview in an iframe, a design chat and a grill beside it. Each chat
// is one long-lived `claude -p` stream-json process; the browser gets their events over SSE and
// posts messages back. Node built-ins only. See README.md next to this file.
//
// usage: node prototypes/two-chat/server.mjs --slug <slug> --route <path>

import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../..')

function fail(message) {
  console.error(`two-chat: ${message}`)
  process.exit(1)
}

const { values: cli } = parseArgs({
  options: { slug: { type: 'string' }, route: { type: 'string' } },
})
if (!cli.slug || !cli.route) {
  fail('usage: node prototypes/two-chat/server.mjs --slug <slug> --route <path>')
}
if (!/^[a-z0-9][a-z0-9-]*$/.test(cli.slug)) {
  fail(`--slug must be a feature folder name like 001-feature-chat-screen, got "${cli.slug}"`)
}
if (!cli.route.startsWith('/')) {
  fail(`--route must be a path starting with /, got "${cli.route}"`)
}
const SLUG = cli.slug
const ROUTE = cli.route

const LOOP = Number(process.env.RALPH_LOOP_ID ?? 0)
const PAGE_PORT = 3300 + LOOP
const PREVIEW_PORT = 3000 + LOOP
const PAGE_ORIGIN = `http://localhost:${PAGE_PORT}`
const PREVIEW_ORIGIN = `http://localhost:${PREVIEW_PORT}`
const PREVIEW_URL = `${PREVIEW_ORIGIN}${ROUTE}`

// Overridable so the browser check can run a fake engine on its own state and role fixture.
const CLAUDE = process.env.CLAUDE_BIN || 'claude'
const STATE_DIR = process.env.TWO_CHAT_STATE_DIR || path.join(HERE, '.state')
const ROLE_FILE =
  process.env.TWO_CHAT_EDITOR_ROLE ||
  path.join(ROOT, 'packages/skills/feature-chat/references/design-editor.md')

const FEATURE_DIR = path.join(ROOT, 'packages/ui/docs/features', SLUG)
const LOG_FILE = path.join(FEATURE_DIR, 'design-log.md')
const STATE_FILE = path.join(STATE_DIR, `${SLUG}.json`)
const TURNS_FILE = path.join(STATE_DIR, `${SLUG}-turns.jsonl`)

const STREAM_ARGS = [
  '-p',
  '--input-format',
  'stream-json',
  '--output-format',
  'stream-json',
  '--verbose',
  '--include-partial-messages',
  '--dangerously-skip-permissions',
]
const ENGINE_ARGS = {
  design: [...STREAM_ARGS, '--model', 'sonnet', '--effort', 'low'],
  grill: [
    ...STREAM_ARGS,
    '--disallowedTools',
    'AskUserQuestion',
    '--model',
    'opus',
    '--effort',
    'xhigh',
  ],
}

const WRITE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
// The classification word: the first word of the editor's reply. While a reply streams, the word
// counts only once something follows it, so "open" isn't read out of "openly".
const WORD = /^\W*(explicit|open)\b/i
const WORD_SO_FAR = /^\W*(explicit|open)(?=\W)/i

const rel = (file) => {
  const relative = path.relative(ROOT, file)
  return relative.startsWith('..') ? file : relative
}
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// ---------- the editor's prime ----------

/**
 * The editor's first user message, as the role file's `## Prime` section says: the ```text block
 * under `## Prime` with `{slug}`, `{route}` and `{url}` filled, a blank line, then the contract
 * (the text between `## Contract` and `## Prime`, trimmed).
 */
function loadPrime() {
  let role
  try {
    role = fs.readFileSync(ROLE_FILE, 'utf8')
  } catch {
    fail(`the editor role ${rel(ROLE_FILE)} is missing (item 2 of the plan writes it)`)
  }
  const contractAt = role.search(/^## Contract[ \t]*$/m)
  const primeAt = role.search(/^## Prime[ \t]*$/m)
  if (contractAt < 0 || primeAt < contractAt) {
    fail(`${rel(ROLE_FILE)} needs a "## Contract" section followed by a "## Prime" section`)
  }
  const contract = role
    .slice(contractAt, primeAt)
    .replace(/^## Contract[^\n]*/, '')
    .trim()
  const afterPrime = role.slice(primeAt).replace(/^## Prime[^\n]*/, '')
  const next = afterPrime.search(/^## /m)
  const section = next < 0 ? afterPrime : afterPrime.slice(0, next)
  const template = section.match(/^```text[ \t]*\n([\s\S]*?)\n```[ \t]*$/m)?.[1]?.trim()
  if (!contract || !template) {
    fail(`${rel(ROLE_FILE)} needs a contract and a \`\`\`text block under "## Prime"`)
  }
  const filled = template
    .replaceAll('{slug}', SLUG)
    .replaceAll('{route}', ROUTE)
    .replaceAll('{url}', PREVIEW_URL)
  return `${filled}\n\n${contract}`
}

const PRIME = loadPrime()

// ---------- state ----------

fs.mkdirSync(STATE_DIR, { recursive: true })
// The ghost route answers 404 until the feature's folder exists. The editor writes the log itself.
fs.mkdirSync(FEATURE_DIR, { recursive: true })

/** `{ design?: sessionId, grill?: sessionId, logSeen: number }` */
let state = {}
try {
  state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'))
} catch {}
function saveState() {
  fs.writeFileSync(STATE_FILE, `${JSON.stringify(state, null, 2)}\n`)
}

// ---------- events to the browser ----------

const history = []
const clients = new Set()

function emit(event) {
  history.push(event)
  const data = `data: ${JSON.stringify(event)}\n\n`
  for (const res of clients) {
    res.write(data)
  }
}

function note(pane, text) {
  console.log(`two-chat [${pane}] ${text}`)
  emit({ pane, kind: 'note', text })
}

// ---------- one chat: a stream-json process, its queue and its current turn ----------

let nextId = 0
let closing = false

class Chat {
  constructor(pane, env) {
    this.pane = pane
    this.env = env
    this.proc = null
    this.queue = []
    this.turn = null
    // Set when the process exits or the prime fails: nothing starts again until the next message.
    this.halted = false
    this.status = ''
  }

  refresh() {
    let status = 'not started'
    if (this.turn) {
      status = this.turn.stopRequested
        ? 'stopping'
        : this.turn.kind === 'prime'
          ? 'priming'
          : 'working'
    } else if (this.proc) {
      status = 'idle'
    } else if (this.started) {
      status = 'stopped'
    }
    const key = `${status}/${this.queue.length}`
    if (key !== this.status) {
      this.status = key
      emit({ pane: this.pane, kind: 'status', status, queued: this.queue.length })
    }
  }

  send(text) {
    const item = { id: ++nextId, kind: 'user', text }
    emit({ pane: this.pane, kind: 'user', id: item.id, text })
    this.queue.push(item)
    this.halted = false
    this.pump()
  }

  /** Writes the next queued message once no turn runs, starting the process when needed. */
  pump() {
    if (closing || this.turn || this.halted || this.queue.length === 0) {
      this.refresh()
      return
    }
    if (!this.proc) {
      this.start()
    }
    this.write(this.queue.shift())
  }

  start() {
    const resume = state[this.pane]
    const args = [...ENGINE_ARGS[this.pane], ...(resume ? ['--resume', resume] : [])]
    const proc = spawn(CLAUDE, args, { cwd: ROOT, env: this.env, stdio: ['pipe', 'pipe', 'pipe'] })
    this.proc = proc
    this.started = true
    this.resumed = Boolean(resume)
    this.heard = false
    this.stderr = ''
    this.liveSession = resume ?? null
    note(this.pane, resume ? `resuming session ${resume}` : 'starting a new session')
    if (!resume && this.pane === 'design') {
      this.queue.unshift({ id: ++nextId, kind: 'prime', text: PRIME })
    }
    proc.stdin.on('error', () => {})
    proc.stderr.setEncoding('utf8')
    proc.stderr.on('data', (chunk) => {
      process.stderr.write(`[${this.pane} stderr] ${chunk}`)
      this.stderr = (this.stderr + chunk).slice(-2000)
    })
    proc.on('error', (error) => this.exited(proc, `could not start "${CLAUDE}": ${error.message}`))
    proc.on('exit', (code, signal) => this.exited(proc, `exited (${signal ?? code})`))
    proc.stdout.setEncoding('utf8')
    let buffer = ''
    proc.stdout.on('data', (chunk) => {
      buffer += chunk
      for (let end = buffer.indexOf('\n'); end >= 0; end = buffer.indexOf('\n')) {
        const line = buffer.slice(0, end)
        buffer = buffer.slice(end + 1)
        if (line.trim()) {
          this.onLine(line)
        }
      }
    })
    this.refresh()
  }

  write(item) {
    let text = item.text
    let logLines = 0
    if (this.pane === 'grill') {
      const lines = takeNewLogLines()
      logLines = lines.length
      if (lines.length > 0) {
        text = `<design-log-new>\n${lines.join('\n')}\n</design-log-new>\n\n${text}`
      }
      if (!state.grill) {
        text = `/feature-chat two-chat ${SLUG}: ${text}`
      }
    }
    this.turn = newTurn(item)
    this.writeLine(
      `${JSON.stringify({ type: 'user', message: { role: 'user', content: text } })}\n`
    )
    emit({ pane: this.pane, kind: 'turn', id: item.id, turnKind: item.kind, logLines })
    this.refresh()
  }

  writeLine(line) {
    this.proc?.stdin.write(line)
  }

  /** The Stop button: an `interrupt` control request. The turn ends; the session stays alive. */
  stop() {
    const turn = this.turn
    if (!turn || !this.proc || turn.stopRequested) {
      return
    }
    turn.stopRequested = true
    this.writeLine(
      `${JSON.stringify({ type: 'control_request', request_id: `stop-${turn.id}`, request: { subtype: 'interrupt' } })}\n`
    )
    turn.stopTimer = setTimeout(() => {
      if (this.turn === turn) {
        note(this.pane, 'no result 15 s after Stop; treating the turn as ended')
        this.endTurn(null, 'interrupted')
      }
    }, 15000)
    this.refresh()
  }

  onLine(line) {
    let event
    try {
      event = JSON.parse(line)
    } catch {
      console.log(`[${this.pane} stdout] ${line}`)
      return
    }
    this.heard = true
    if (event.session_id && event.session_id !== this.liveSession) {
      this.liveSession = event.session_id
      // The editor's session is kept only once it is primed, so a restart never resumes an
      // editor that didn't read the screen.
      if (this.pane === 'grill' || this.turn?.kind !== 'prime') {
        state[this.pane] = event.session_id
        saveState()
      }
    }
    if (event.type === 'control_response') {
      if (event.response?.subtype === 'error') {
        note(this.pane, `control request failed: ${event.response.error}`)
      }
      return
    }
    if (event.type === 'control_request') {
      // Nothing is expected here with --dangerously-skip-permissions. Answer so the turn isn't stuck.
      note(this.pane, `the engine asked "${event.request?.subtype}", which this page can't answer`)
      this.writeLine(
        `${JSON.stringify({ type: 'control_response', response: { subtype: 'error', request_id: event.request_id, error: 'not supported by the two-chat page' } })}\n`
      )
      return
    }
    if (event.type === 'result') {
      if (this.turn) {
        this.endTurn(event)
      }
      return
    }
    if (event.parent_tool_use_id) {
      return
    }
    if (event.type === 'stream_event') {
      const turn = this.currentTurn()
      const inner = event.event ?? {}
      if (inner.type === 'message_start') {
        turn.messageId = inner.message?.id ?? null
      } else if (inner.type === 'content_block_delta' && inner.delta?.type === 'text_delta') {
        turn.streamed.add(turn.messageId)
        this.text(turn, turn.messageId, inner.delta.text)
      }
    } else if (event.type === 'assistant') {
      const turn = this.currentTurn()
      const messageId = event.message?.id ?? null
      for (const block of event.message?.content ?? []) {
        if (block.type === 'text' && !turn.streamed.has(messageId)) {
          this.text(turn, messageId, block.text ?? '')
        } else if (block.type === 'tool_use' && !turn.toolIds.has(block.id)) {
          turn.toolIds.add(block.id)
          this.tool(turn, block)
        }
      }
    }
  }

  /** The running turn, or a new one when the engine starts a turn by itself (a hook's rewake). */
  currentTurn() {
    if (!this.turn) {
      this.turn = newTurn({ id: ++nextId, kind: 'rewake', text: null })
      emit({ pane: this.pane, kind: 'turn', id: this.turn.id, turnKind: 'rewake', logLines: 0 })
      this.refresh()
    }
    return this.turn
  }

  text(turn, messageId, chunk) {
    if (!chunk) {
      return
    }
    let text = chunk
    if (turn.textMessage && turn.textMessage !== messageId && !turn.text.endsWith('\n')) {
      text = `\n${text}`
    }
    turn.textMessage = messageId
    turn.firstText ??= Date.now()
    turn.text += text
    emit({ pane: this.pane, kind: 'delta', text })
    if (this.pane === 'design' && !turn.word) {
      const word = turn.text.match(WORD_SO_FAR)?.[1]
      if (word) {
        turn.word = word.toLowerCase()
        emit({ pane: this.pane, kind: 'word', word: turn.word })
      }
    }
  }

  tool(turn, block) {
    const input = block.input ?? {}
    const target =
      input.file_path ??
      input.notebook_path ??
      input.path ??
      input.pattern ??
      input.command ??
      input.url ??
      input.skill ??
      input.description ??
      ''
    const shown = typeof target === 'string' ? shorten(target) : ''
    turn.tools.push(block.name)
    if (WRITE_TOOLS.has(block.name)) {
      turn.firstWrite ??= Date.now()
      if (typeof input.file_path === 'string') {
        turn.files.add(shorten(input.file_path))
      }
    }
    emit({ pane: this.pane, kind: 'tool', line: shown ? `${block.name} ${shown}` : block.name })
  }

  endTurn(result, why) {
    const turn = this.turn
    this.turn = null
    clearTimeout(turn.stopTimer)
    const done = Date.now()
    const reason = why ?? (turn.stopRequested ? 'interrupted' : result?.is_error ? 'error' : 'done')
    const seconds = (t) => (t ? Number(((t - turn.t0) / 1000).toFixed(2)) : null)
    const timings = {
      first_text_s: seconds(turn.firstText),
      first_write_s: seconds(turn.firstWrite),
      done_s: seconds(done),
    }
    const word = this.pane === 'design' ? (turn.text.match(WORD)?.[1]?.toLowerCase() ?? null) : null
    const error = result?.is_error
      ? String(result.result ?? result.subtype ?? '').slice(0, 300)
      : null
    emit({ pane: this.pane, kind: 'end', id: turn.id, reason, word, timings, error })
    if (this.pane === 'design') {
      const row = {
        at: new Date(turn.t0).toISOString(),
        slug: SLUG,
        kind: turn.kind === 'user' ? 'request' : turn.kind,
        request: turn.kind === 'user' ? turn.request : null,
        word,
        sent_to_first_write_s: timings.first_write_s,
        sent_to_done_s: timings.done_s,
        sent_to_first_text_s: timings.first_text_s,
        end: reason,
        tools: turn.tools,
        files_written: [...turn.files],
        cost_usd: result?.total_cost_usd ?? null,
        session: this.liveSession,
      }
      fs.appendFileSync(TURNS_FILE, `${JSON.stringify(row)}\n`)
    }
    if (turn.kind === 'prime') {
      this.primed(turn, reason, error)
    }
    if (why === 'exit' && this.resumed && !this.heard && turn.kind !== 'rewake') {
      // The message never reached a live session: send it again once a new session is up.
      this.queue.unshift(turn.item)
    }
    this.pump()
  }

  /** No request goes to the editor before it replies `ready`; otherwise the next message primes a new one. */
  primed(turn, reason, error) {
    const ready = reason === 'done' && /^\W*ready\W*$/i.test(turn.text.trim())
    if (!ready) {
      const why =
        error ?? (reason === 'done' ? `replied "${turn.text.trim().slice(0, 200)}"` : reason)
      note(this.pane, `the prime failed (${why}); send a message to prime a new editor`)
      const proc = this.proc
      this.proc = null
      this.halted = true
      proc?.kill('SIGTERM')
      return
    }
    state.design = this.liveSession
    saveState()
    note(this.pane, `editor ready in ${((Date.now() - turn.t0) / 1000).toFixed(1)} s`)
  }

  exited(proc, why) {
    if (this.proc !== proc) {
      return
    }
    this.proc = null
    if (closing) {
      return
    }
    const tail = this.stderr.trim().split('\n').slice(-3).join(' | ')
    note(this.pane, `the ${this.pane} process ${why}${tail ? `: ${tail}` : ''}`)
    // A resumed process that dies before saying anything had a session that is gone: start a new
    // one once. Any other exit waits for the next message, so a broken engine isn't respawned in a loop.
    const staleResume = this.resumed && !this.heard
    if (staleResume) {
      note(this.pane, `could not resume session ${state[this.pane]}; starting a new one`)
      delete state[this.pane]
      saveState()
    } else {
      this.halted = true
    }
    if (this.turn) {
      this.endTurn(null, 'exit')
    }
    if (staleResume && this.pane === 'design' && !this.proc) {
      this.start()
    }
    this.pump()
  }

  kill(signal = 'SIGTERM') {
    const proc = this.proc
    if (!proc) {
      return Promise.resolve()
    }
    return new Promise((resolve) => {
      proc.once('exit', resolve)
      proc.kill(signal)
    })
  }
}

function newTurn(item) {
  return {
    id: item.id,
    kind: item.kind,
    item,
    request: item.text,
    t0: Date.now(),
    text: '',
    word: null,
    firstText: null,
    firstWrite: null,
    messageId: null,
    textMessage: null,
    streamed: new Set(),
    toolIds: new Set(),
    tools: [],
    files: new Set(),
    stopRequested: false,
    stopTimer: null,
  }
}

function shorten(target) {
  const shown = path.isAbsolute(target) && target.startsWith(ROOT) ? rel(target) : target
  const line = shown.replace(/\s+/g, ' ').trim()
  return line.length > 100 ? `${line.slice(0, 99)}…` : line
}

const baseEnv = { ...process.env }
// An effort set in the environment would override the --effort each chat is started with.
delete baseEnv.CLAUDE_EFFORT
delete baseEnv.CLAUDE_CODE_EFFORT_LEVEL

const chats = {
  design: new Chat('design', { ...baseEnv, DESIGN_EDITOR: '1', DESIGN_EDITOR_URL: PREVIEW_URL }),
  grill: new Chat('grill', baseEnv),
}
for (const chat of Object.values(chats)) {
  chat.refresh()
}

// ---------- the design log: new lines go to the grill with its next message ----------

function readLogEntries() {
  try {
    return fs
      .readFileSync(LOG_FILE, 'utf8')
      .split('\n')
      .filter((line) => line.startsWith('- ['))
  } catch {
    return []
  }
}

let logEntries = readLogEntries()
if (typeof state.logSeen !== 'number') {
  state.logSeen = logEntries.length
  saveState()
}

function emitLog() {
  emit({ pane: 'grill', kind: 'log', lines: logEntries.slice(state.logSeen) })
}

function takeNewLogLines() {
  logEntries = readLogEntries()
  const lines = logEntries.slice(state.logSeen)
  state.logSeen = logEntries.length
  saveState()
  emitLog()
  return lines
}

// Polls, so it works before the editor has created the log.
fs.watchFile(LOG_FILE, { interval: 400 }, () => {
  logEntries = readLogEntries()
  if (state.logSeen > logEntries.length) {
    state.logSeen = logEntries.length
    saveState()
  }
  emitLog()
})
emitLog()

// ---------- the preview ----------

let preview = null

function portOpen(port) {
  return new Promise((resolve) => {
    const socket = net.connect(port, 'localhost')
    socket.setTimeout(1000)
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('timeout', () => {
      socket.destroy()
      resolve(false)
    })
    socket.once('error', () => resolve(false))
  })
}

function previewEvent(ready, warning = null) {
  emit({ pane: 'preview', kind: 'preview', ready, url: PREVIEW_URL, warning })
}

async function startPreview() {
  if (await portOpen(PREVIEW_PORT)) {
    const warning = `Port ${PREVIEW_PORT} already answers, so the page uses that server. Picks and ghosts need it started with DESIGN_KIT_PARENT_ORIGIN=${PAGE_ORIGIN} and DESIGN_KIT_FEATURE=${SLUG}.`
    console.warn(`two-chat: ${warning}`)
    previewEvent(true, warning)
    return
  }
  console.log(`two-chat: starting the preview on ${PREVIEW_ORIGIN}`)
  preview = spawn('pnpm', ['--filter', '@harness/ui', 'dev'], {
    cwd: ROOT,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      PORT: String(PREVIEW_PORT),
      DESIGN_KIT_PARENT_ORIGIN: PAGE_ORIGIN,
      DESIGN_KIT_FEATURE: SLUG,
    },
  })
  for (const stream of [preview.stdout, preview.stderr]) {
    stream.setEncoding('utf8')
    stream.on('data', (chunk) => {
      for (const line of chunk.split('\n')) {
        if (line.trim()) {
          console.log(`[preview] ${line}`)
        }
      }
    })
  }
  const proc = preview
  proc.on('exit', (code, signal) => {
    preview = null
    if (!closing) {
      note('preview', `the preview's next dev exited (${signal ?? code})`)
      previewEvent(false)
    }
  })
  while (!closing && preview === proc && !(await portOpen(PREVIEW_PORT))) {
    await wait(500)
  }
  if (preview === proc) {
    previewEvent(true)
  }
}

function killPreview(signal) {
  if (!preview) {
    return
  }
  try {
    // next dev runs under pnpm and a shell: signal the whole group.
    process.kill(-preview.pid, signal)
  } catch {}
}

// ---------- HTTP ----------

const CONFIG = {
  kind: 'config',
  boot: Date.now(),
  slug: SLUG,
  route: ROUTE,
  previewUrl: PREVIEW_URL,
  previewOrigin: PREVIEW_ORIGIN,
  pageOrigin: PAGE_ORIGIN,
  logFile: rel(LOG_FILE),
  turnsFile: rel(TURNS_FILE),
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

/**
 * The chats run with --dangerously-skip-permissions, so only this page may post to them: a local
 * Host (no DNS rebinding), a same-origin Origin, and a JSON body (a cross-site form can't send one
 * without a preflight, which is never answered).
 */
function allowedPost(req) {
  const host = req.headers.host ?? ''
  const hostname = host.replace(/:\d+$/, '')
  const origin = req.headers.origin
  return (
    LOCAL_HOSTS.has(hostname) &&
    (!origin || origin === `http://${host}`) &&
    (req.headers['content-type'] ?? '').startsWith('application/json')
  )
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = ''
    req.setEncoding('utf8')
    req.on('data', (chunk) => {
      body += chunk
      if (body.length > 1_000_000) {
        reject(new Error('body too large'))
        req.destroy()
      }
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'))
      } catch (error) {
        reject(error)
      }
    })
    req.on('error', reject)
  })
}

function events(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  })
  const replay = [CONFIG, ...history].map((event) => `data: ${JSON.stringify(event)}\n\n`)
  res.write(replay.join(''))
  clients.add(res)
  req.on('close', () => clients.delete(res))
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', PAGE_ORIGIN)
  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(fs.readFileSync(path.join(HERE, 'index.html')))
    return
  }
  if (req.method === 'GET' && url.pathname === '/events') {
    events(req, res)
    return
  }
  const action = url.pathname.match(/^\/api\/(design|grill)\/(send|stop)$/)
  if (req.method === 'POST' && action) {
    if (!allowedPost(req)) {
      res.writeHead(403).end()
      return
    }
    const chat = chats[action[1]]
    if (action[2] === 'stop') {
      chat.stop()
      res.writeHead(204).end()
      return
    }
    try {
      const body = await readJson(req)
      if (typeof body.text !== 'string' || !body.text.trim()) {
        res.writeHead(400).end('text is required')
        return
      }
      chat.send(body.text.trim())
      res.writeHead(204).end()
    } catch (error) {
      res.writeHead(400).end(String(error.message ?? error))
    }
    return
  }
  res.writeHead(404).end()
})

server.on('error', (error) => fail(`the page can't listen on ${PAGE_PORT}: ${error.message}`))
server.listen(PAGE_PORT, () => {
  console.log(`two-chat: ${PAGE_ORIGIN} (slug ${SLUG}, preview ${PREVIEW_URL})`)
  console.log(`two-chat: design turn timings go to ${rel(TURNS_FILE)}`)
})

const heartbeat = setInterval(() => {
  for (const res of clients) {
    res.write(': ping\n\n')
  }
}, 20000)

// ---------- start, and stop the children on exit ----------

async function shutdown() {
  if (closing) {
    return
  }
  closing = true
  console.log('two-chat: stopping')
  clearInterval(heartbeat)
  fs.unwatchFile(LOG_FILE)
  for (const res of clients) {
    res.end()
  }
  server.close()
  killPreview('SIGTERM')
  const exits = Object.values(chats).map((chat) => chat.kill())
  await Promise.race([Promise.all(exits), wait(3000)])
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
process.on('exit', () => {
  killPreview('SIGKILL')
  for (const chat of Object.values(chats)) {
    chat.proc?.kill('SIGKILL')
  }
})

startPreview()
// The editor is primed at start (or resumed); the grill starts on its first message.
chats.design.start()
chats.design.pump()
