import { createContext, useContext } from 'react'

import type { AuthenticatedUser } from '@/features/authentication/authApi'

export interface AuthContextValue {
  user: AuthenticatedUser | null
  isAuthenticated: boolean
  logoutError: string | null
  signIn: (credentials: { email: string; password: string }) => Promise<void>
  signUp: (details: {
    name: string
    email: string
    password: string
    password_confirmation: string
  }) => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.')
  }
  return context
}
