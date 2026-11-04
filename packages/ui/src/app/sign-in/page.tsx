import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import styles from './page.module.css'
import { SignInForm } from './sign-in-form'

export const metadata: Metadata = {
  title: 'Sign in',
}

export default async function SignInPage() {
  if (await getSession()) {
    redirect('/')
  }
  return (
    <main className={styles.page}>
      <div className={styles.panel}>
        <p className={styles.brand}>Harness</p>
        <h1 className={styles.title}>Sign in</h1>
        <SignInForm />
      </div>
    </main>
  )
}
