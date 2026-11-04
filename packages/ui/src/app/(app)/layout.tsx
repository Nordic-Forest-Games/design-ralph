import { Stubbed } from '@harness/design-kit'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { UserMenu } from '@/components/shell/user-menu'
import { getSession } from '@/lib/auth/session'
import styles from './layout.module.css'

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await getSession()
  if (!session) {
    redirect('/sign-in')
  }
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand}>
          Harness
        </Link>
        <nav className={styles.nav} aria-label="Main" />
        <Stubbed by="auth/get-session">
          <UserMenu user={session.user} />
        </Stubbed>
      </header>
      <main className={styles.main}>{children}</main>
    </div>
  )
}
