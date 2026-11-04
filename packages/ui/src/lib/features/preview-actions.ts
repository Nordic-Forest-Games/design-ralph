'use server'
import { requireSession } from './access'
import { restartPreview } from './preview'
import type { FeatureRef, RestartPreviewResult } from './types'

/** The server action behind Restart preview: the preview as it now stands, or the message to show beside the button. */
export async function restartPreviewAction(feature: FeatureRef): Promise<RestartPreviewResult> {
  try {
    await requireSession()
    return { preview: await restartPreview(feature) }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Something went wrong. Try again.' }
  }
}
