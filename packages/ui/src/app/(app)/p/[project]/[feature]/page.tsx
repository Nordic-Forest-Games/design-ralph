import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { readChatState } from '@/lib/features/composer'
import { getFeature } from '@/lib/features/feature'
import { ChatScreen } from './chat-screen'

type Params = Promise<{ project: string; feature: string }>

// The title and the page both need the feature: one lookup per request. The arguments are strings
// because `cache` compares them by value.
const loadFeature = cache((project: string, feature: string) => getFeature({ project, feature }))

// A project or feature that doesn't exist is a 404 inside the app shell (D94).
async function featureOrNotFound(params: Params) {
  const { project, feature } = await params
  const summary = await loadFeature(project, feature)
  if (!summary) {
    notFound()
  }
  return { ref: { project, feature }, summary }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { summary } = await featureOrNotFound(params)
  return { title: summary.title }
}

// The pane and the transcript read their own data, part by part, so the page waits only for the feature
// and the chat state. A chat state that can't be read shows as a disconnected chat, not as the route's
// error page.
export default async function FeatureChatPage({ params }: { params: Params }) {
  const { ref } = await featureOrNotFound(params)
  const chatState = await readChatState(ref)
  return <ChatScreen feature={ref} chatState={chatState} />
}
