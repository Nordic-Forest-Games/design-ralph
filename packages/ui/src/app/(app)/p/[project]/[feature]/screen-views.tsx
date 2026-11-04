'use client'
import { type ReactNode, useState } from 'react'
import { Tab, Tabs, TabsList } from '@/components/ui'
import styles from './chat-screen.module.css'

type View = 'chat' | 'pane'

/**
 * The screen's grid. On desktop the pane and the chat sit side by side (D8). Below 48rem there is
 * one column and a switch at the top shows the chat or the pane (D55). Both stay mounted, so the
 * draft, the transcript's scroll and the preview keep their place when the user flips.
 */
export function ScreenViews({ pane, chat }: { pane: ReactNode; chat: ReactNode }) {
  const [view, setView] = useState<View>('chat')
  return (
    <div className={styles.screen} data-view={view}>
      <Tabs value={view} onValueChange={(value: View) => setView(value)} className={styles.switch}>
        <TabsList aria-label="View">
          <Tab value="chat" className={styles.switchTab}>
            Chat
          </Tab>
          <Tab value="pane" className={styles.switchTab}>
            App
          </Tab>
        </TabsList>
      </Tabs>
      <div className={`${styles.slot} ${styles.paneSlot}`}>{pane}</div>
      <div className={`${styles.slot} ${styles.chatSlot}`}>{chat}</div>
    </div>
  )
}
