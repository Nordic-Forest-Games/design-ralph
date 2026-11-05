'use client'
import { isDesignMode } from '@harness/design-kit'
import { useState } from 'react'
import { Button } from './button'
import styles from './ghost.module.css'

export interface GhostProps {
  /** Stable id, kebab-case: what the design log calls it. */
  id: string
  /** What it would be, in a few words ("Empty state"). */
  label: string
  /** Why the user will likely need it, in one line. */
  reason: string
}

/**
 * Something the user hasn't asked for but likely needs, shown instead of built. Accept or Dismiss
 * writes one line to the feature's design log and changes no source file. Design mode only.
 */
export function Ghost({ id, label, reason }: GhostProps) {
  const [answer, setAnswer] = useState<'accept' | 'dismiss' | null>(null)
  if (!isDesignMode() || answer === 'dismiss') {
    return null
  }
  const send = (action: 'accept' | 'dismiss') => {
    setAnswer(action)
    void postAnswer({ id, label, action, feature: featureFromUrl() })
  }
  return (
    <aside className={styles.ghost} data-ghost={id} aria-label={`Suggestion: ${label}`}>
      <div className={styles.text}>
        <span className={styles.label}>{label}</span>
        <span className={styles.reason}>{reason}</span>
      </div>
      {answer === 'accept' ? (
        <span className={styles.reason}>Accepted</span>
      ) : (
        <div className={styles.actions}>
          <Button size="sm" variant="secondary" onClick={() => send('accept')}>
            Accept
          </Button>
          <Button size="sm" variant="ghost" onClick={() => send('dismiss')}>
            Dismiss
          </Button>
        </div>
      )}
    </aside>
  )
}

/** The feature in a `/p/<project>/<feature>` URL. The route prefers `DESIGN_KIT_FEATURE`. */
function featureFromUrl(): string | undefined {
  const [, p, , feature] = window.location.pathname.split('/')
  return p === 'p' && feature ? feature : undefined
}

async function postAnswer(body: {
  id: string
  label: string
  action: 'accept' | 'dismiss'
  feature?: string
}) {
  const response = await fetch('/design-kit/ghost', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    console.error(`Ghost ${body.id}: the design log was not written`, await response.text())
  }
}
