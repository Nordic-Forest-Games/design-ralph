import type { ChatState, FeatureRef } from '@/lib/features/types'
import { Transcript } from './chat/transcript'
import styles from './chat-screen.module.css'
import { Composer } from './composer/composer'
import { Pane } from './pane/pane'
import { ScreenViews } from './screen-views'
import { ChatSessionProvider } from './shared/chat-session'

export function ChatScreen({ feature, chatState }: { feature: FeatureRef; chatState: ChatState }) {
  return (
    <ScreenViews
      pane={<Pane feature={feature} />}
      chat={
        <ChatSessionProvider turnRunning={chatState.turnRunning} connection={chatState.connection}>
          <div className={styles.chat}>
            <Transcript feature={feature} />
            <Composer feature={feature} />
          </div>
        </ChatSessionProvider>
      }
    />
  )
}
