'use client'
import { type KeyboardEvent, useEffect, useRef, useState, useTransition } from 'react'
import { AlertIcon, Badge, Button, Checkbox, CheckIcon, Textarea } from '@/components/ui'
import { answerQuestionAction } from '@/lib/features/transcript-actions'
import type { FeatureRef, QuestionAnswer, QuestionEntry } from '@/lib/features/types'
import styles from './question-card.module.css'

/**
 * One question the agent asked (D23, D52, D64): a button per option with the recommended one
 * marked, and "Other" for text of the user's own. A multi-select question shows checkboxes, with
 * "Other" as one more, and one Send answer for all of them. Once answered it collapses to the
 * chosen answer.
 */
export function QuestionCard({ feature, entry }: { feature: FeatureRef; entry: QuestionEntry }) {
  const [answer, setAnswer] = useState<QuestionAnswer | null>(entry.answer)
  const [otherOpen, setOtherOpen] = useState(false)
  const [otherText, setOtherText] = useState('')
  const [chosen, setChosen] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const textarea = useRef<HTMLTextAreaElement>(null)
  const answered = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(entry.answer === null)

  useEffect(() => {
    if (otherOpen) {
      textarea.current?.focus()
    }
  }, [otherOpen])

  // The button that was clicked is gone once the card collapses: keep keyboard focus on the card.
  useEffect(() => {
    if (answer && wasOpen.current) {
      answered.current?.focus()
    }
  }, [answer])

  function submit(next: QuestionAnswer) {
    setError(null)
    startTransition(async () => {
      const result = await answerQuestionAction(feature, {
        requestId: entry.requestId,
        question: entry.question,
        answer: next,
      })
      if ('error' in result) {
        setError(result.error)
      } else {
        setAnswer(result.answered.answer)
      }
    })
  }

  function sendOther() {
    const text = otherText.trim()
    if (text) {
      submit({ kind: 'other', text })
    }
  }

  function toggle(label: string, checked: boolean) {
    setChosen((current) => (checked ? [...current, label] : current.filter((l) => l !== label)))
  }

  // A ticked "Other" counts only with its text, and never goes unsaid: Send waits until it has some.
  const otherValue = otherOpen ? otherText.trim() : ''
  const canSubmitChosen =
    (chosen.length > 0 || otherValue !== '') && (!otherOpen || otherValue !== '')

  function submitChosen() {
    if (!canSubmitChosen) {
      return
    }
    // In the order the agent listed them, not the order they were ticked.
    const labels = entry.options.map((option) => option.label).filter((l) => chosen.includes(l))
    submit({ kind: 'options', labels, ...(otherValue && { other: otherValue }) })
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      if (entry.multiSelect) {
        submitChosen()
      } else {
        sendOther()
      }
    }
  }

  if (answer) {
    return (
      <div ref={answered} tabIndex={-1} className={styles.answered}>
        <CheckIcon className={styles.check} />
        <div className={styles.answeredText}>
          <p className={styles.answeredQuestion}>{entry.question}</p>
          <p className={styles.answeredValue}>{answerText(answer)}</p>
        </div>
      </div>
    )
  }

  return (
    <fieldset className={styles.card} disabled={pending}>
      <legend className={styles.question}>{entry.question}</legend>
      <div className={styles.body}>
        {entry.multiSelect ? (
          <>
            <div className={styles.choices}>
              {entry.options.map((option) => (
                <Checkbox
                  key={option.label}
                  className={styles.choice}
                  checked={chosen.includes(option.label)}
                  onCheckedChange={(checked) => toggle(option.label, checked)}
                  disabled={pending}
                >
                  <span className={styles.choiceText}>
                    <span className={styles.optionHead}>
                      <span className={styles.optionLabel}>{option.label}</span>
                      {option.recommended && <Badge tone="accent">Recommended</Badge>}
                    </span>
                    <span className={styles.optionDescription}>{option.description}</span>
                  </span>
                </Checkbox>
              ))}
              <Checkbox
                className={styles.choice}
                checked={otherOpen}
                onCheckedChange={setOtherOpen}
                disabled={pending}
              >
                <span className={styles.optionLabel}>Other</span>
              </Checkbox>
            </div>
            {otherOpen && (
              <Textarea
                ref={textarea}
                rows={2}
                aria-label="Your own answer"
                placeholder="Write your own answer"
                value={otherText}
                onChange={(event) => setOtherText(event.target.value)}
                onKeyDown={onKeyDown}
              />
            )}
            <div className={styles.submit}>
              <Button
                variant="primary"
                size="sm"
                disabled={!canSubmitChosen}
                onClick={submitChosen}
              >
                Send answer
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className={styles.options}>
              {entry.options.map((option) => (
                <Button
                  key={option.label}
                  className={styles.option}
                  onClick={() => submit({ kind: 'option', label: option.label })}
                >
                  <span className={styles.optionHead}>
                    <span className={styles.optionLabel}>{option.label}</span>
                    {option.recommended && <Badge tone="accent">Recommended</Badge>}
                  </span>
                  <span className={styles.optionDescription}>{option.description}</span>
                </Button>
              ))}
              <Button
                className={styles.option}
                aria-expanded={otherOpen}
                onClick={() => setOtherOpen((open) => !open)}
              >
                <span className={styles.optionLabel}>Other</span>
              </Button>
            </div>
            {otherOpen && (
              <div className={styles.other}>
                <Textarea
                  ref={textarea}
                  rows={2}
                  aria-label="Your own answer"
                  placeholder="Write your own answer"
                  value={otherText}
                  onChange={(event) => setOtherText(event.target.value)}
                  onKeyDown={onKeyDown}
                />
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!otherText.trim()}
                  onClick={sendOther}
                >
                  Send answer
                </Button>
              </div>
            )}
          </>
        )}
        {error && (
          <p role="alert" className={styles.error}>
            <AlertIcon className={styles.errorIcon} />
            <span>{error}</span>
          </p>
        )}
      </div>
    </fieldset>
  )
}

/** What the answered card shows: the chosen label, one line per label and for text of their own, or just their text. */
function answerText(answer: QuestionAnswer): string {
  switch (answer.kind) {
    case 'option':
      return answer.label
    case 'options':
      return (answer.other ? [...answer.labels, answer.other] : answer.labels).join('\n')
    case 'other':
      return answer.text
  }
}
