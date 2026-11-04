'use server'
import { requireSession } from './access'
import { answerQuestion } from './transcript'
import type { AnswerQuestionInput, AnswerQuestionResult, FeatureRef } from './types'

/** The server action behind a question card: the answer as recorded, or the message to show on the card. */
export async function answerQuestionAction(
  feature: FeatureRef,
  input: AnswerQuestionInput
): Promise<AnswerQuestionResult> {
  try {
    await requireSession()
    return { answered: await answerQuestion(feature, input) }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Something went wrong. Try again.' }
  }
}
