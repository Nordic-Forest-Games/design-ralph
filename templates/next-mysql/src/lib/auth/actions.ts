'use server'
import { redirect } from 'next/navigation'
import { endSession, startSession } from './session'
import type { SignInState } from './types'

export async function signIn(_previous: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get('email') ?? '').trim()
  const password = String(form.get('password') ?? '')
  if (!email || !password) {
    return { email, error: 'Enter your email and password.' }
  }
  try {
    await startSession({ email, password })
  } catch (error) {
    return {
      email,
      error: error instanceof Error ? error.message : 'Something went wrong. Try again.',
    }
  }
  redirect('/')
}

export async function signOut(): Promise<void> {
  await endSession()
  redirect('/sign-in')
}
