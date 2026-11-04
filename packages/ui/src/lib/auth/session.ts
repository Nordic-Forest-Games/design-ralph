import 'server-only'
import { stub } from '@harness/design-kit'
import type { Credentials, Session } from './types'

/**
 * STUB: The signed-in user's session, or null when nobody is signed in. Real: reads the httpOnly
 * `session` cookie, looks the token up in `session` (MySQL), joins its `user`, and returns null
 * when the cookie is missing, unknown or past `expires_at`.
 */
export async function getSession(): Promise<Session | null> {
  return stub('auth/get-session')
}

/**
 * STUB: Signs a user in. Real: finds `user` by email (case-insensitive), verifies the password
 * against its argon2id hash, inserts a `session` row valid for 30 days, and sets the httpOnly,
 * SameSite=Lax `session` cookie. Throws "Email or password is wrong." for an unknown email or a
 * wrong password, the same message for both.
 */
export async function startSession(
  credentials: Pick<Credentials, 'email' | 'password'>
): Promise<Session> {
  return stub('auth/start-session', { email: credentials.email })
}

/**
 * STUB: Signs the current user out. Real: deletes the `session` row for the cookie's token and
 * clears the cookie. Does nothing when nobody is signed in.
 */
export async function endSession(): Promise<void> {
  await stub('auth/end-session')
}
