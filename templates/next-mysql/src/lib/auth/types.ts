export type Role = 'admin' | 'member'

export interface User {
  id: string
  name: string
  email: string
  role: Role
}

export interface Session {
  user: User
  expiresAt: string
}

export interface Credentials {
  email: string
  password: string
}

export interface SignInState {
  error?: string
  email?: string
}
