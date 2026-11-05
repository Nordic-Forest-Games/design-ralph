'use client'
import { isPickMessage, Stubbed } from '@harness/design-kit'
import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
  useTransition,
} from 'react'
import { AlertIcon, Button, Textarea } from '@/components/ui'
import { sendMessageAction, stopTurnAction } from '@/lib/features/composer-actions'
import { MAX_PICKS, sendMessageLimitError, TOO_MANY_PICKS_ERROR } from '@/lib/features/limits'
import { samePick } from '@/lib/features/picks'
import type { FeatureRef, PickedElement } from '@/lib/features/types'
import { useChatSession } from '../shared/chat-session'
import { FEATURE_SENTENCE } from '../shared/feature-sentence'
import { PickChips } from '../shared/pick-chips'
import { PREVIEW_FRAME_ID } from '../shared/preview-frame-id'
import styles from './composer.module.css'
import { ConnectionBanner } from './connection-banner'

/**
 * The message input at the bottom of the chat (D10): the elements picked in the preview as chips,
 * the text, Send, and Stop while the agent is mid-turn. Enter sends, Shift+Enter adds a line (D29).
 * Send stays enabled mid-turn, and while the session is down behind the banner above it: the
 * message waits in the transcript as queued (D27, D67). A message over the limits (D92) is refused
 * here with an inline error and stays in the input; so is an 11th pick, which is not added.
 */
export function Composer({ feature }: { feature: FeatureRef }) {
  const { turnRunning, setTurnRunning, connection, addSent, settleSent, dropSent, chatEmpty } =
    useChatSession()
  const connected = connection === 'connected'
  const [text, setText] = useState('')
  const [picks, setPicks] = useState<PickedElement[]>([])
  const [error, setError] = useState<string | null>(null)
  // A refusal to send or to pick (D92). It goes as soon as the draft changes, and Send brings it
  // back if the limit still holds.
  const [limitError, setLimitError] = useState<string | null>(null)
  const [, startSend] = useTransition()
  const [, startStop] = useTransition()
  const input = useRef<HTMLTextAreaElement>(null)

  // Click-to-select (D54): the design kit in the preview posts the element that was Alt-clicked.
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const frame = document.getElementById(PREVIEW_FRAME_ID)
      // The preview runs on its own port (D90), so its origin is the frame's, not the harness's.
      if (
        !(frame instanceof HTMLIFrameElement) ||
        event.source !== frame.contentWindow ||
        event.origin !== new URL(frame.src, window.location.href).origin ||
        !isPickMessage(event.data)
      ) {
        return
      }
      const { src, component, add, text, owner } = event.data
      // A preview on an older kit sends no text or owner (D116).
      const picked: PickedElement = {
        src,
        component,
        ...(text ? { text } : {}),
        ...(owner ? { owner: { src: owner.src, component: owner.component } } : {}),
      }
      let next: PickedElement[]
      if (!add) {
        next = [picked]
      } else if (picks.some((pick) => samePick(pick, picked))) {
        next = picks
      } else {
        next = [...picks, picked]
      }
      // The 11th pick is not added (D92).
      if (next.length > MAX_PICKS) {
        setLimitError(TOO_MANY_PICKS_ERROR)
      } else {
        setPicks(next)
        setLimitError(null)
      }
      // The user types about the element they just picked (D62). The click happened in the iframe.
      input.current?.focus()
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [picks])

  function send() {
    const message = text.trim()
    if (!message) {
      return
    }
    const sentPicks = picks
    const refused = sendMessageLimitError({ text: message, picks: sentPicks })
    if (refused) {
      setLimitError(refused)
      return
    }
    // The agent reads it when its turn ends, or when the session is back.
    const queued = turnRunning || !connected
    // A message sent to an idle, connected agent starts its turn.
    const startsTurn = !queued
    const key = addSent({
      kind: 'user',
      text: message,
      picks: sentPicks,
      status: queued ? 'queued' : 'read',
    })
    if (startsTurn) {
      setTurnRunning(true)
    }
    setText('')
    setPicks([])
    setError(null)
    setLimitError(null)
    startSend(async () => {
      const result = await sendMessageAction(feature, { text: message, picks: sentPicks })
      if ('error' in result) {
        // Not sent: take it back out of the transcript and give the user their draft again.
        dropSent(key)
        if (startsTurn) {
          setTurnRunning(false)
        }
        setText((draft) => (draft.trim() ? `${message}\n${draft}` : message))
        setPicks((draft) => [
          ...sentPicks,
          ...draft.filter((p) => !sentPicks.some((s) => samePick(s, p))),
        ])
        setError(result.error)
      } else {
        settleSent(key, result.sent)
      }
    })
  }

  function stop() {
    setError(null)
    setTurnRunning(false)
    // The Stop button is gone once the turn ends: keep keyboard focus in the composer.
    input.current?.focus()
    startStop(async () => {
      const result = await stopTurnAction(feature)
      if ('error' in result) {
        setTurnRunning(true)
        setError(result.error)
      }
    })
  }

  function onTextChange(value: string) {
    setText(value)
    setLimitError(null)
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    send()
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      send()
    }
  }

  return (
    <Stubbed
      by={[
        '001-feature-chat-screen/get-chat-state',
        '001-feature-chat-screen/reconnect-chat',
        '001-feature-chat-screen/send-message',
        '001-feature-chat-screen/stop-turn',
      ]}
    >
      <ConnectionBanner feature={feature} />
      <form className={styles.composer} aria-label="Send a message" onSubmit={onSubmit}>
        <PickChips
          picks={picks}
          className={styles.picks}
          onRemove={(removed) => {
            setPicks((current) => current.filter((p) => !samePick(p, removed)))
            setLimitError(null)
          }}
        />
        <Textarea
          ref={input}
          className={styles.input}
          rows={2}
          aria-label="Message"
          placeholder={chatEmpty ? FEATURE_SENTENCE : undefined}
          value={text}
          onChange={(event) => onTextChange(event.target.value)}
          onKeyDown={onKeyDown}
        />
        {(limitError ?? error) && (
          <p role="alert" className={styles.error}>
            <AlertIcon className={styles.errorIcon} />
            <span>{limitError ?? error}</span>
          </p>
        )}
        <div className={styles.actions}>
          {turnRunning && connected && <Button onClick={stop}>Stop</Button>}
          <Button type="submit" variant="primary" disabled={!text.trim()}>
            Send
          </Button>
        </div>
      </form>
    </Stubbed>
  )
}
