import { Stubbed } from '@harness/design-kit'
import { Suspense } from 'react'
import { getTranscript } from '@/lib/features/transcript'
import type { FeatureRef, TranscriptEntry } from '@/lib/features/types'
import { Loaded } from '../shared/loaded'
import { Markdown } from '../shared/markdown'
import { BuilderCard } from './builder-card'
import { QuestionCard } from './question-card'
import { SentMessages } from './sent-messages'
import styles from './transcript.module.css'
import { TranscriptFrame } from './transcript-frame'
import { TranscriptSkeleton } from './transcript-skeleton'
import { UnfinishedNote } from './unfinished-note'
import { UserMessage } from './user-message'
import { WorkLine } from './work-line'

/**
 * The chat so far, in the order it happened: messages, the agent's questions, builders' status
 * and the agent's tool work (D9, D23 to D25, D27, D30). It reads its own data under its own
 * Suspense boundary, so the composer is usable while it loads or if it fails (D69, D70).
 */
export function Transcript({ feature }: { feature: FeatureRef }) {
  return (
    <Stubbed
      by={[
        '001-feature-chat-screen/get-transcript',
        '001-feature-chat-screen/answer-question',
        '001-feature-chat-screen/send-message',
      ]}
    >
      <div className={styles.slot}>
        <Suspense fallback={<TranscriptSkeleton />}>
          <Loaded load={() => getTranscript(feature)} failure="Couldn't load the chat.">
            {(entries) => (
              <TranscriptFrame empty={entries.length === 0}>
                {entries.map((entry) => (
                  <Entry key={entry.id} feature={feature} entry={entry} />
                ))}
                <SentMessages />
              </TranscriptFrame>
            )}
          </Loaded>
        </Suspense>
      </div>
    </Stubbed>
  )
}

function Entry({ feature, entry }: { feature: FeatureRef; entry: TranscriptEntry }) {
  switch (entry.kind) {
    case 'user':
      return <UserMessage entry={entry} />
    case 'agent':
      return (
        <li className={styles.entry}>
          <span className={styles.srOnly}>Agent</span>
          <Markdown compact>{entry.markdown}</Markdown>
          {entry.unfinished && <UnfinishedNote kind={entry.unfinished} />}
        </li>
      )
    case 'question':
      return (
        <li className={styles.entry}>
          <QuestionCard feature={feature} entry={entry} />
        </li>
      )
    case 'builder':
      return (
        <li className={styles.entry}>
          <BuilderCard entry={entry} />
        </li>
      )
    case 'work':
      return (
        <li className={styles.entry}>
          <WorkLine steps={entry.steps} />
        </li>
      )
  }
}
