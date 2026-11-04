import 'server-only'
import { getSession } from '@/lib/auth/session'
import type { Session } from '@/lib/auth/types'

/** What a caller without a session is told by this feature's data functions and actions (D93). */
export const SIGNED_OUT_ERROR = "You're signed out. Sign in again to keep going."

/**
 * The first line of every data function and action of this feature (D93): the caller's session, or
 * a thrown "You're signed out" error. Any signed-in user may do everything, so there is no role to
 * check. An action's catch turns the error into its `{ error }` result.
 */
export async function requireSession(): Promise<Session> {
  const session = await getSession()
  if (!session) {
    throw new Error(SIGNED_OUT_ERROR)
  }
  return session
}
