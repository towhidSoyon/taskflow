import { apiClient } from '@/lib/api/apiClient'

export interface AuthenticatedUser {
  id: number
  name: string
  email: string
  email_verified_at: string | null
}

interface AuthTokenResponse {
  data: {
    token_type: 'Bearer'
    access_token: string
    user: AuthenticatedUser
  }
}

interface UserResponse {
  data: AuthenticatedUser
}

interface MessageResponse {
  data: {
    message: string
  }
}

export interface LoginCredentials {
  email: string
  password: string
}

export interface RegistrationDetails extends LoginCredentials {
  name: string
  password_confirmation: string
}

export async function login(credentials: LoginCredentials): Promise<AuthTokenResponse['data']> {
  const response = await apiClient.post<AuthTokenResponse>('/auth/login', credentials)
  return response.data.data
}

export async function register(details: RegistrationDetails): Promise<AuthTokenResponse['data']> {
  const response = await apiClient.post<AuthTokenResponse>('/auth/register', details)
  return response.data.data
}

export async function getAuthenticatedUser(): Promise<AuthenticatedUser> {
  const response = await apiClient.get<UserResponse>('/auth/me')
  return response.data.data
}

export async function logout(): Promise<void> {
  await apiClient.post<MessageResponse>('/auth/logout')
}
