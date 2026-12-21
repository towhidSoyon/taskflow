import axios from 'axios'

import { toApiError } from '@/lib/api/apiError'

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 15_000,
  headers: {
    Accept: 'application/json',
  },
})

let accessToken: string | null = null
let onUnauthorized: (() => void) | null = null

export function setApiAccessToken(token: string | null): void {
  accessToken = token
}

export function setApiUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler
}

apiClient.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.set('Authorization', `Bearer ${accessToken}`)
  }

  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401 && accessToken !== null) {
      accessToken = null
      onUnauthorized?.()
    }

    return Promise.reject(toApiError(error))
  },
)

export { apiClient }
