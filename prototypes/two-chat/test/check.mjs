// The page's browser check, on fake engines (fake-claude.mjs) and a static stand-in for the preview.
// usage, from the repo root: node prototypes/two-chat/test/check.mjs
//
// It runs the server as RALPH_LOOP_ID 57 (page 3357, preview 3057), so it never meets a real
// `next dev` or a running prototype, and keeps its state in a temporary folder. The one file it
// writes in the repo is the design log of the slug `zz-two-chat-check`, removed at the end.

import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../..')
const { chromium } = createRequire(path.join(ROOT, 'packages/design-kit/package.json'))(
  '@playwright/test'
)

const LOOP = Number(process.env.CHECK_LOOP_ID ?? 57)
const PAGE = `http://localhost:${3300 + LOOP}`
const PREVIEW_PORT = 3000 + LOOP
const SLUG = 'zz-two-chat-check'
const ROUTE = '/p/harness/zz-two-chat-check'
const FEATURE_DIR = path.join(ROOT, 'packages/ui/docs/features', SLUG)
const DESIGN_LOG = path.join(FEATURE_DIR, 'design-log.md')
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'two-chat-check-'))
const STATE = path.join(TMP, 'state')
const FAKE_LOG = path.join(TMP, 'fake.jsonl')

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function until(what, fn, ms = 10000) {
  const start = Date.now()
  for (;;) {
    const value = await fn()
    if (value) {
      return value
    }
    if (Date.now() - start > ms) {
      throw new Error(`timed out after ${ms} ms: ${what}`)
    }
    await sleep(50)
  }
}

function pass(what) {
  console.log(`PASS ${what}`)
}

function fakeLog() {
  try {
    return fs
      .readFileSync(FAKE_LOG, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line))
  } catch {
    return []
  }
}

// ---------- the preview stand-in: a page that posts a pick on Alt-click, as the kit does ----------

const PICK = {
  type: 'design-kit:pick',
  src: 'packages/ui/src/components/ui/badge.tsx:11',
  component: 'Badge',
  text: 'Recommended',
  owner: {
    src: 'packages/ui/src/app/(app)/p/[project]/[feature]/chat/question-card.tsx:120',
    component: 'QuestionCard',
  },
}
const PREVIEW_HTML = `<!doctype html><title>Fake preview</title><h1>Fake preview</h1>
<button id="pick">Recommended</button>
<script>
document.getElementById('pick').addEventListener('click', (event) => {
  if (!event.altKey) return
  parent.postMessage({ ...${JSON.stringify(PICK)}, add: event.shiftKey }, ${JSON.stringify(PAGE)})
})
</script>`

const preview = http.createServer((_req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html' })
  res.end(PREVIEW_HTML)
})

// ---------- the server ----------

function startServer() {
  const server = spawn(
    process.execPath,
    [path.join(ROOT, 'prototypes/two-chat/server.mjs'), '--slug', SLUG, '--route', ROUTE],
    {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        RALPH_LOOP_ID: String(LOOP),
        CLAUDE_BIN: path.join(HERE, 'fake-claude.mjs'),
        TWO_CHAT_STATE_DIR: STATE,
        TWO_CHAT_EDITOR_ROLE: path.join(HERE, 'editor-role.fixture.md'),
        FAKE_CLAUDE_LOG: FAKE_LOG,
        FAKE_DESIGN_LOG: DESIGN_LOG,
      },
    }
  )
  server.output = ''
  for (const stream of [server.stdout, server.stderr]) {
    stream.setEncoding('utf8')
    stream.on('data', (chunk) => {
      server.output += chunk
    })
  }
  server.exited = new Promise((resolve) => server.on('exit', resolve))
  return server
}

async function stopServer(server) {
  server.kill('SIGTERM')
  await Promise.race([server.exited, sleep(5000)])
}

function alive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

// ---------- the check ----------

const design = '#design'
const grill = '#grill'

async function lastReply(page, pane) {
  return page.locator(`${pane} .reply`).last()
}

async function main() {
  fs.rmSync(FEATURE_DIR, { recursive: true, force: true })
  await new Promise((resolve) => preview.listen(PREVIEW_PORT, resolve))
  let server = startServer()
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await until('the page answers', () =>
      page
        .goto(PAGE)
        .then(() => true)
        .catch(() => false)
    )

    // The iframe loads the preview, and the page warns that the reused server needs the env.
    await page.frameLocator('#frame').getByRole('heading', { name: 'Fake preview' }).waitFor()
    await page.locator('#preview-warning', { hasText: 'DESIGN_KIT_PARENT_ORIGIN' }).waitFor()
    assert.ok(fs.existsSync(FEATURE_DIR), 'the server creates the feature folder')
    pass('the iframe loads the preview; a reused preview gets the env warning')

    // The editor is primed at start with the filled prime and the contract after it.
    await page.locator(`${design} .status`, { hasText: /^idle$/ }).waitFor()
    const editorSpawn = fakeLog().find((x) => x.role === 'editor' && x.event === 'spawn')
    assert.equal(editorSpawn.editorUrl, `http://localhost:${PREVIEW_PORT}${ROUTE}`)
    assert.ok(!editorSpawn.args.includes('--resume'))
    assert.ok(editorSpawn.args.join(' ').includes('--model sonnet --effort low'))
    const prime = fakeLog().find((x) => x.role === 'editor' && x.event === 'message')
    assert.equal(
      prime.text,
      `Editor for ${SLUG} at ${ROUTE}, preview http://localhost:${PREVIEW_PORT}${ROUTE}. Reply "ready".\n\nCONTRACT: start with explicit or open.`
    )
    const primeReply = page.locator(`${design} .reply`).first()
    await primeReply.locator('.foot', { hasText: 'done' }).waitFor()
    assert.ok(await primeReply.locator('.word').isHidden(), 'the prime reply gets no word')
    pass('the editor is primed with the filled prime and the contract, and replies ready, untagged')

    // A design message streams back, with its word and timings.
    const designInput = page.locator(`${design} textarea`)
    await designInput.fill('add a way to filter')
    await designInput.press('Enter')
    const first = await lastReply(page, design)
    await until('a delta shows before the turn ends', async () => {
      const [text, foot] = await Promise.all([
        first.locator('.body').textContent(),
        first.locator('.foot').textContent(),
      ])
      return text.includes('open') && foot === ''
    })
    await first.locator('.foot', { hasText: 'done' }).waitFor()
    assert.equal(await first.locator('.word').textContent(), 'open')
    assert.match(
      await first.locator('.foot').textContent(),
      /^first write \d+\.\d s · done \d+\.\d s$/
    )
    assert.equal(
      await first.locator('.tool').textContent(),
      'Edit packages/ui/src/app/fake-box.tsx'
    )
    assert.match(await first.locator('.body').textContent(), /Sketched a box for that\./)
    assert.equal(await first.locator('strong').textContent(), 'box')
    const turns = fs
      .readFileSync(path.join(STATE, `${SLUG}-turns.jsonl`), 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line))
    const row = turns.at(-1)
    assert.equal(turns[0].kind, 'prime')
    assert.equal(row.kind, 'request')
    assert.equal(row.request, 'add a way to filter')
    assert.equal(row.word, 'open')
    assert.ok(row.sent_to_first_write_s > 0 && row.sent_to_done_s > row.sent_to_first_write_s)
    pass(
      'a design message streams back as markdown with its word, a tool line and timings, logged to jsonl'
    )

    // A message sent mid-turn waits for the turn.
    await designInput.fill('a slow one')
    await designInput.press('Enter')
    await page.locator(`${design} .reply`).nth(2).waitFor()
    await designInput.fill('second while busy')
    await designInput.press('Enter')
    const queued = page.locator(`${design} .user`, { hasText: 'second while busy' })
    await queued.locator('.queued').waitFor()
    await page.locator(`${design} .status`, { hasText: '1 queued' }).waitFor()
    await page.locator(`${design} .reply`).nth(3).locator('.foot', { hasText: 'done' }).waitFor({
      timeout: 15000,
    })
    const second = fakeLog().find((x) => x.event === 'message' && x.text === 'second while busy')
    assert.equal(second.midTurn, false, 'the queued message reached the engine after the turn')
    assert.equal(await queued.locator('.queued').count(), 0)
    pass('a message sent mid-turn is queued and sent when the turn ends')

    // Stop interrupts the turn, and the session takes the next message.
    await designInput.fill('a long one')
    await designInput.press('Enter')
    const long = page.locator(`${design} .reply`).nth(4)
    await long.locator('.body', { hasText: 'more more' }).waitFor()
    await page.locator(`${design} .stop`).click()
    await long.locator('.foot', { hasText: 'interrupted' }).waitFor({ timeout: 5000 })
    const interrupt = fakeLog().find((x) => x.event === 'interrupt')
    assert.equal(interrupt?.midTurn, true)
    await page.locator(`${design} .status`, { hasText: /^idle$/ }).waitFor()
    assert.equal(fakeLog().filter((x) => x.role === 'editor' && x.event === 'spawn').length, 1)
    pass('Stop sends an interrupt and the turn ends as interrupted; the process lives on')

    // A grill message carries the new design log lines, and its → design line copies over.
    const logLines = fs
      .readFileSync(DESIGN_LOG, 'utf8')
      .split('\n')
      .filter((line) => line.startsWith('- ['))
    assert.equal(logLines.length, 3)
    await page.locator(`${grill} .badge`, { hasText: '3 new log lines' }).waitFor()
    const grillInput = page.locator(`${grill} textarea`)
    await grillInput.fill('What about filters?')
    await grillInput.press('Control+Enter')
    const grillReply = page.locator(`${grill} .reply`).first()
    await grillReply.locator('.foot', { hasText: 'done' }).waitFor()
    assert.match(await grillReply.textContent(), /prefix=yes design-log-new=3/)
    // Markdown renders, bold split across deltas included; raw HTML and code stay text.
    assert.equal(await grillReply.locator('p strong').textContent(), 'Recommended:')
    assert.equal(await grillReply.locator('p code').textContent(), 'chips')
    assert.equal(await grillReply.locator('b').count(), 0)
    assert.match(await grillReply.locator('p').first().textContent(), /<b>raw<\/b>/)
    assert.equal(await grillReply.locator('h4').textContent(), 'Options')
    assert.deepEqual(await grillReply.locator('ol li').allTextContents(), ['one', 'two'])
    assert.equal(await grillReply.locator('ol em').textContent(), 'two')
    assert.equal(await grillReply.locator('pre').textContent(), 'not **bold**')
    assert.equal(
      await grillReply.locator('.request').textContent(),
      'Copy to design→ design: make the header blue'
    )
    const grillMessage = fakeLog().find((x) => x.role === 'grill' && x.event === 'message')
    assert.equal(
      grillMessage.text,
      `/feature-chat two-chat ${SLUG}: <design-log-new>\n${logLines.join('\n')}\n</design-log-new>\n\nWhat about filters?`
    )
    const grillSpawn = fakeLog().find((x) => x.role === 'grill' && x.event === 'spawn')
    assert.ok(
      grillSpawn.args
        .join(' ')
        .includes('--disallowedTools AskUserQuestion --model opus --effort xhigh')
    )
    assert.equal(grillSpawn.editorUrl, null)
    assert.ok(await page.locator(`${grill} .badge`).isHidden())
    await designInput.fill('')
    await grillReply.getByRole('button', { name: 'Copy to design' }).click()
    assert.equal(await designInput.inputValue(), 'make the header blue')
    pass(
      'a grill message carries the new log lines and the prefix; its markdown renders, safely; → design copies to the composer'
    )

    await grillInput.fill('And sorting?')
    await grillInput.press('Control+Enter')
    await page.locator(`${grill} .reply`).nth(1).locator('.foot', { hasText: 'done' }).waitFor()
    const grillMessages = fakeLog().filter((x) => x.role === 'grill' && x.event === 'message')
    assert.equal(grillMessages[1].text, 'And sorting?')
    pass('the next grill message has no prefix and no log block when nothing is new')

    // An Alt-click pick lands in the design composer in slice 5's format; Shift+Alt adds.
    const pickLine = `Picked: Badge (${PICK.src}) in QuestionCard (${PICK.owner.src}) "Recommended"`
    const pickButton = page.frameLocator('#frame').locator('#pick')
    await designInput.fill('')
    await pickButton.click({ modifiers: ['Alt'] })
    await until('the pick reaches the empty composer', async () =>
      (await designInput.inputValue()).includes('Picked: ')
    )
    assert.equal(
      await designInput.inputValue(),
      `\n${pickLine}`,
      'one empty line before a lone pick'
    )
    await page.keyboard.type('make it red')
    assert.equal(
      await designInput.inputValue(),
      `make it red\n${pickLine}`,
      'typing after a lone pick goes on its own line'
    )
    await designInput.fill('make it red')
    await pickButton.click({ modifiers: ['Alt'] })
    await until('the pick reaches the composer', async () =>
      (await designInput.inputValue()).includes('Picked: ')
    )
    assert.equal(await designInput.inputValue(), `make it red\n\n${pickLine}`)
    await pickButton.click({ modifiers: ['Alt', 'Shift'] })
    await until('the second pick is added', async () =>
      (await designInput.inputValue()).endsWith(`${pickLine}\n${pickLine}`)
    )
    await pickButton.click({ modifiers: ['Alt'] })
    await until('a plain pick replaces the picks', async () =>
      (await designInput.inputValue()).endsWith(`\n\n${pickLine}`)
    )
    pass('Alt-click picks go into the design composer as Picked: lines')

    // A restart resumes both sessions without priming, and stops its children.
    const pids = fakeLog()
      .filter((x) => x.event === 'spawn')
      .map((x) => x.pid)
    await stopServer(server)
    await until('the fake engines exit with the server', () => pids.every((pid) => !alive(pid)))
    const saved = JSON.parse(fs.readFileSync(path.join(STATE, `${SLUG}.json`), 'utf8'))
    assert.ok(saved.design && saved.grill)
    server = startServer()
    await sleep(500)
    await until('the page answers again', () =>
      page
        .reload()
        .then(() => true)
        .catch(() => false)
    )
    await page.locator(`${design} .status`, { hasText: /^idle$/ }).waitFor()
    await designInput.fill('after restart')
    await designInput.press('Enter')
    await page.locator(`${design} .reply`).first().locator('.foot', { hasText: 'done' }).waitFor()
    await grillInput.fill('Still there?')
    await grillInput.press('Control+Enter')
    await page.locator(`${grill} .reply`).first().locator('.foot', { hasText: 'done' }).waitFor()
    const spawns = fakeLog().filter((x) => x.event === 'spawn')
    const editor2 = spawns.filter((x) => x.role === 'editor').at(-1)
    const grill2 = spawns.filter((x) => x.role === 'grill').at(-1)
    assert.deepEqual(editor2.args.slice(-2), ['--resume', saved.design])
    assert.deepEqual(grill2.args.slice(-2), ['--resume', saved.grill])
    const editor2Messages = fakeLog().filter((x) => x.event === 'message' && x.pid === editor2.pid)
    assert.deepEqual(
      editor2Messages.map((x) => x.text),
      ['after restart'],
      'no prime after a restart'
    )
    const grill2Messages = fakeLog().filter((x) => x.event === 'message' && x.pid === grill2.pid)
    assert.match(
      grill2Messages[0].text,
      /^<design-log-new>\n- \[sketch\] Box\d+: a grey box ← "after restart"\n<\/design-log-new>\n\nStill there\?$/
    )
    pass('a restart resumes both sessions with --resume and skips the prime')
  } catch (error) {
    console.error(server.output.slice(-3000))
    throw error
  } finally {
    await browser.close()
    await stopServer(server)
    preview.close()
    fs.rmSync(FEATURE_DIR, { recursive: true, force: true })
    fs.rmSync(TMP, { recursive: true, force: true })
  }
}

await main()
console.log('two-chat check: all passed')
