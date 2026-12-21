import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import {
  type AuthenticatedUser,
  login as requestLogin,
  logout as requestLogout,
  register as requestRegistration,
  type LoginCredentials,
  type RegistrationDetails,
} from '@/features/authentication/authApi'
import { AuthContext, type AuthContextValue } from '@/features/authentication/AuthContext'
import { setApiAccessToken, setApiUnauthorizedHandler } from '@/lib/api/apiClient'

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null)
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const queryClient = useQueryClient()

  useEffect(() => {
    setApiUnauthorizedHandler(() => {
      queryClient.clear()
      setUser(null)
    })
    return () => setApiUnauthorizedHandler(null)
  }, [queryClient])

  const signIn = useCallback(
    async (credentials: LoginCredentials) => {
      setLogoutError(null)
      const result = await requestLogin(credentials)
      queryClient.clear()
      setApiAccessToken(result.access_token)
      setUser(result.user)
    },
    [queryClient],
  )

  const signUp = useCallback(
    async (details: RegistrationDetails) => {
      setLogoutError(null)
      const result = await requestRegistration(details)
      queryClient.clear()
      setApiAccessToken(result.access_token)
      setUser(result.user)
    },
    [queryClient],
  )

  const signOut = useCallback(async () => {
    try {
      await requestLogout()
      setLogoutError(null)
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : 'Unable to sign out. Please try again.',
      )
    } finally {
      setApiAccessToken(null)
      queryClient.clear()
      setUser(null)
    }
  }, [queryClient])

  const value: AuthContextValue = useMemo(
    () => ({ user, isAuthenticated: user !== null, logoutError, signIn, signUp, signOut }),
    [user, logoutError, signIn, signUp, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
