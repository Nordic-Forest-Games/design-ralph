'use client'
import { type ReactNode, useEffect, useLayoutEffect, useRef } from 'react'
import { useChatSession } from '../shared/chat-session'
import { FEATURE_SENTENCE } from '../shared/feature-sentence'
import styles from './transcript.module.css'

/**
 * The transcript's scroll area: it opens scrolled to the bottom, where the newest entry is, and
 * follows the user's own messages down. A chat with no entries asks for the feature's description
 * until the user sends the first message (D56).
 */
export function TranscriptFrame({ empty, children }: { empty: boolean; children: ReactNode }) {
  const frame = useRef<HTMLElement>(null)
  const { sent, setTranscriptEmpty } = useChatSession()
  const scrolledFor = useRef<number | null>(null)

  // On open, and again when a message is sent. A settled message changes nothing about the count.
  useLayoutEffect(() => {
    const element = frame.current
    if (element && scrolledFor.current !== sent.length) {
      scrolledFor.current = sent.length
      element.scrollTop = element.scrollHeight
    }
  })

  // Tells the composer, so its placeholder echoes the prompt while the prompt shows.
  useEffect(() => {
    setTranscriptEmpty(empty)
    return () => setTranscriptEmpty(false)
  }, [empty, setTranscriptEmpty])

  return (
    <section ref={frame} aria-label="Chat transcript" className={styles.frame}>
      <ol className={styles.entries}>{children}</ol>
      {empty && sent.length === 0 && (
        <p className={styles.prompt}>
          <span className={styles.promptLead}>Describe the feature:</span> {FEATURE_SENTENCE}
        </p>
      )}
    </section>
  )
}
