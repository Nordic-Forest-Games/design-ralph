'use client'
import { useActionState } from 'react'
import { Button, Field, Input } from '@/components/ui'
import { signIn } from '@/lib/auth/actions'
import styles from './page.module.css'

export function SignInForm() {
  const [state, action, pending] = useActionState(signIn, {})
  return (
    <form action={action} className={styles.form}>
      <Field label="Email" name="email">
        <Input type="email" autoComplete="email" defaultValue={state.email} required />
      </Field>
      <Field label="Password" name="password">
        <Input type="password" autoComplete="current-password" required />
      </Field>
      {state.error && (
        <p role="alert" className={styles.error}>
          {state.error}
        </p>
      )}
      <Button type="submit" variant="primary" disabled={pending} className={styles.submit}>
        {pending ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  )
}
