'use client'
import { Menu as BaseMenu } from '@base-ui/react/menu'
import { useTransition } from 'react'
import { Button, Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from '@/components/ui'
import { signOut } from '@/lib/auth/actions'
import type { User } from '@/lib/auth/types'
import styles from './user-menu.module.css'

export function UserMenu({ user }: { user: User }) {
  const [pending, startTransition] = useTransition()
  return (
    <Menu>
      <MenuTrigger render={<Button variant="ghost" size="sm" className={styles.trigger} />}>
        <span className={styles.avatar} aria-hidden="true">
          {initials(user.name)}
        </span>
        <span className={styles.name}>{user.name}</span>
      </MenuTrigger>
      <MenuPopup align="end">
        <BaseMenu.Group>
          <BaseMenu.GroupLabel className={styles.who}>
            <span className={styles.whoName}>{user.name}</span>
            <span className={styles.email}>{user.email}</span>
          </BaseMenu.GroupLabel>
        </BaseMenu.Group>
        <MenuSeparator />
        <MenuItem disabled={pending} onClick={() => startTransition(() => signOut())}>
          {pending ? 'Signing out…' : 'Sign out'}
        </MenuItem>
      </MenuPopup>
    </Menu>
  )
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}
