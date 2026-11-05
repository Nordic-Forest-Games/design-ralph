#!/usr/bin/env node
// A stand-in for `claude -p --input-format stream-json --output-format stream-json`, for the page's
// browser check. It speaks the same event shapes: a system init with a session id, streamed text
// deltas, assistant messages with tool_use blocks, a result per turn, and the `interrupt` control
// request. The server sets DESIGN_EDITOR=1 for the editor; without it, this is the grill.
//
// Editor: its first message in a new session is the prime and gets `ready`. Every other message
// gets a reply starting `open`, an Edit tool_use, and a line appended to FAKE_DESIGN_LOG. A message
// with "slow" streams slowly; one with "long" streams for 30 s with no edit, until interrupted.
// Grill: says whether its message had the `/feature-chat two-chat ` prefix and how many lines its
// `<design-log-new>` block held, then writes some markdown (with raw HTML, which must show as text)
// and asks for a design change with a `→ design: ` line.
//
// FAKE_CLAUDE_LOG gets one JSON line per spawn, user message and interrupt, for the check to read.

import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'

const args = process.argv.slice(2)
const resumeAt = args.indexOf('--resume')
const resumed = resumeAt >= 0
const session = resumed ? args[resumeAt + 1] : randomUUID()
const role = process.env.DESIGN_EDITOR === '1' ? 'editor' : 'grill'

function record(entry) {
  if (process.env.FAKE_CLAUDE_LOG) {
    const line = { t: Date.now(), pid: process.pid, role, session, ...entry }
    fs.appendFileSync(process.env.FAKE_CLAUDE_LOG, `${JSON.stringify(line)}\n`)
  }
}

function out(event) {
  process.stdout.write(`${JSON.stringify({ ...event, session_id: session })}\n`)
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

record({
  event: 'spawn',
  args,
  editorUrl: process.env.DESIGN_EDITOR_URL ?? null,
})

const queue = []
let turn = null
let inited = false
let messages = 0
let edits = 0

readline.createInterface({ input: process.stdin }).on('line', (line) => {
  const message = JSON.parse(line)
  if (message.type === 'control_request') {
    if (message.request?.subtype === 'interrupt') {
      record({ event: 'interrupt', midTurn: Boolean(turn) })
      if (turn) {
        turn.interrupted = true
      }
    }
    out({
      type: 'control_response',
      response: { subtype: 'success', request_id: message.request_id },
    })
    return
  }
  if (message.type !== 'user') {
    return
  }
  const text = message.message.content
  record({ event: 'message', n: messages, text, midTurn: Boolean(turn) })
  messages += 1
  queue.push(text)
  if (!turn) {
    run()
  }
})

async function run() {
  while (queue.length > 0) {
    turn = { interrupted: false, n: messages - queue.length }
    await reply(queue.shift())
    turn = null
  }
}

/** One assistant message: its text streamed as deltas, then the whole message. */
async function streamText(parts, delay) {
  const id = `msg_${randomUUID()}`
  let text = ''
  out({
    type: 'stream_event',
    parent_tool_use_id: null,
    event: { type: 'message_start', message: { id, role: 'assistant', content: [] } },
  })
  out({
    type: 'stream_event',
    parent_tool_use_id: null,
    event: { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
  })
  for (const part of parts) {
    if (turn.interrupted) {
      break
    }
    text += part
    out({
      type: 'stream_event',
      parent_tool_use_id: null,
      event: { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: part } },
    })
    await sleep(delay)
  }
  out({
    type: 'stream_event',
    parent_tool_use_id: null,
    event: { type: 'content_block_stop', index: 0 },
  })
  out({
    type: 'assistant',
    parent_tool_use_id: null,
    message: { id, role: 'assistant', content: [{ type: 'text', text }] },
  })
  return { id, text }
}

function appendLogLine(request) {
  const file = process.env.FAKE_DESIGN_LOG
  if (!file) {
    return
  }
  fs.mkdirSync(path.dirname(file), { recursive: true })
  if (!fs.existsSync(file)) {
    fs.writeFileSync(
      file,
      '# Design log: fake\n\nFormat: `- [<tag>] <box>: <what> ← "<request>"`\n\n'
    )
  }
  edits += 1
  fs.appendFileSync(file, `- [sketch] Box${edits}: a grey box ← ${JSON.stringify(request)}\n`)
}

async function reply(text) {
  if (!inited) {
    inited = true
    out({ type: 'system', subtype: 'init', cwd: process.cwd(), model: 'fake', tools: [] })
  }
  const started = Date.now()
  const prime = role === 'editor' && !resumed && turn.n === 0
  let replyText = ''
  if (prime) {
    replyText = (await streamText(['ready'], 50)).text
  } else if (role === 'editor' && /\blong\b/.test(text)) {
    replyText = (await streamText(Array(300).fill('more '), 100)).text
  } else if (role === 'editor') {
    const delay = /\bslow\b/.test(text) ? 500 : 250
    const first = await streamText(['open', '\n'], delay)
    if (!turn.interrupted) {
      const toolId = `toolu_${randomUUID()}`
      out({
        type: 'assistant',
        parent_tool_use_id: null,
        message: {
          id: first.id,
          role: 'assistant',
          content: [
            {
              type: 'tool_use',
              id: toolId,
              name: 'Edit',
              input: {
                file_path: path.join(process.cwd(), 'packages/ui/src/app/fake-box.tsx'),
                old_string: 'a',
                new_string: 'b',
              },
            },
          ],
        },
      })
      appendLogLine(text)
      await sleep(delay)
      out({
        type: 'user',
        parent_tool_use_id: null,
        message: {
          role: 'user',
          content: [{ type: 'tool_result', tool_use_id: toolId, content: 'ok' }],
        },
      })
      const second = await streamText(['Sketched ', 'a **box** ', 'for that.'], delay)
      replyText = `${first.text}${second.text}`
    }
  } else {
    const block = text.match(/<design-log-new>\n([\s\S]*?)\n<\/design-log-new>/)
    const lines = block ? block[1].split('\n').filter(Boolean).length : 0
    const prefixed = text.startsWith('/feature-chat two-chat ') ? 'yes' : 'no'
    replyText = (
      await streamText(
        [
          `prefix=${prefixed} `,
          `design-log-new=${lines}\n`,
          '**Recom',
          'mended:** keep `chips` <b>raw</b>\n',
          '## Options\n1. one\n2. *two*\n',
          '```\nnot **bold**\n```\n',
          '→ design: make the header blue\n',
          'What should happen on an empty list?',
        ],
        150
      )
    ).text
  }
  out({
    type: 'result',
    subtype: turn.interrupted ? 'error_during_execution' : 'success',
    is_error: false,
    duration_ms: Date.now() - started,
    num_turns: 1,
    result: replyText,
    total_cost_usd: 0,
  })
}
