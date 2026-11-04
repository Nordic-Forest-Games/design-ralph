'use client'
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ChatConnection, UserMessageEntry } from '@/lib/features/types'

/** A message the user sent from this page. `key` stays the same when the server's entry replaces the optimistic one. */
export interface SentMessage {
  key: string
  entry: UserMessageEntry
}

interface ChatSession {
  /** Messages sent from this page, oldest first. The server renders the transcript it had at load; these come after it. */
  sent: SentMessage[]
  /** The agent is mid-turn: Stop shows, and a message sent now is queued. */
  turnRunning: boolean
  setTurnRunning(running: boolean): void
  /** Whether the session's process is up (D67). Anything but `connected` shows the banner, and a message sent now is queued. */
  connection: ChatConnection
  setConnection(connection: ChatConnection): void
  /** Shows a message at once, before the server has it. Returns the key to settle or drop it by. */
  addSent(entry: Omit<UserMessageEntry, 'id'>): string
  /** Swaps in the entry the server returned. The message keeps the status the user already saw. */
  settleSent(key: string, entry: UserMessageEntry): void
  /** Takes a message back out, when the server refused it. */
  dropSent(key: string): void
  /** A brand-new chat (D56): the transcript loaded empty and the user hasn't sent anything yet. */
  chatEmpty: boolean
  /** The transcript tells the session whether the chat it loaded is empty. */
  setTranscriptEmpty(empty: boolean): void
}

const ChatSessionContext = createContext<ChatSession | null>(null)

/**
 * The part of the chat the transcript and the composer share: what the user sent from this page,
 * whether the agent is mid-turn, whether the session is connected and whether the chat is brand
 * new. Stubs don't persist, so a sent message lives here until the page reloads.
 */
export function ChatSessionProvider({
  turnRunning: initialRunning,
  connection: initialConnection,
  children,
}: {
  /** The server's word on it. A new value (the overlay forcing a stub state) replaces what the page believed. */
  turnRunning: boolean
  /** The server's word on it, taken the same way. */
  connection: ChatConnection
  children: ReactNode
}) {
  const [turnRunning, setTurnRunning] = useState(initialRunning)
  const [seenRunning, setSeenRunning] = useState(initialRunning)
  if (seenRunning !== initialRunning) {
    setSeenRunning(initialRunning)
    setTurnRunning(initialRunning)
  }
  const [connection, setConnection] = useState(initialConnection)
  const [seenConnection, setSeenConnection] = useState(initialConnection)
  if (seenConnection !== initialConnection) {
    setSeenConnection(initialConnection)
    setConnection(initialConnection)
  }
  const [sent, setSent] = useState<SentMessage[]>([])
  const [transcriptEmpty, setTranscriptEmpty] = useState(false)
  const counter = useRef(0)

  const addSent = useCallback((entry: Omit<UserMessageEntry, 'id'>) => {
    counter.current += 1
    const key = `sending-${counter.current}`
    setSent((current) => [...current, { key, entry: { ...entry, id: key } }])
    return key
  }, [])
  const settleSent = useCallback((key: string, entry: UserMessageEntry) => {
    setSent((current) =>
      current.map((message) =>
        message.key === key ? { key, entry: { ...entry, status: message.entry.status } } : message
      )
    )
  }, [])
  const dropSent = useCallback((key: string) => {
    setSent((current) => current.filter((message) => message.key !== key))
  }, [])

  const chatEmpty = transcriptEmpty && sent.length === 0
  const value = useMemo(
    () => ({
      sent,
      turnRunning,
      setTurnRunning,
      connection,
      setConnection,
      addSent,
      settleSent,
      dropSent,
      chatEmpty,
      setTranscriptEmpty,
    }),
    [sent, turnRunning, connection, addSent, settleSent, dropSent, chatEmpty]
  )
  return <ChatSessionContext value={value}>{children}</ChatSessionContext>
}

export function useChatSession(): ChatSession {
  const session = useContext(ChatSessionContext)
  if (!session) {
    throw new Error('useChatSession needs a <ChatSessionProvider> above it')
  }
  return session
}
