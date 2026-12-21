import {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type AxiosHeaderValue,
  type AxiosResponse,
} from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { apiClient, setApiAccessToken, setApiUnauthorizedHandler } from '@/lib/api/apiClient'

const originalAdapter: NonNullable<typeof apiClient.defaults.adapter> =
  apiClient.defaults.adapter ?? 'xhr'

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
  setApiAccessToken(null)
  setApiUnauthorizedHandler(null)
})

function errorAdapter(
  status: number,
  data: { message: string; errors?: Record<string, string[]> },
): AxiosAdapter {
  return async (config) => {
    const response: AxiosResponse = {
      data,
      status,
      statusText: status === 401 ? 'Unauthorized' : 'Unprocessable Entity',
      headers: new AxiosHeaders(),
      config,
    }

    throw new AxiosError(data.message, AxiosError.ERR_BAD_REQUEST, config, undefined, response)
  }
}

describe('apiClient authentication and errors', () => {
  it('attaches the in-memory bearer token and clears it after an authenticated 401', async () => {
    const onUnauthorized = vi.fn()
    const requestHeaders: AxiosHeaderValue[] = []
    let requestCount = 0
    setApiAccessToken('private-session-token')
    setApiUnauthorizedHandler(onUnauthorized)
    apiClient.defaults.adapter = async (config) => {
      requestHeaders.push(config.headers.get('Authorization'))
      requestCount += 1

      if (requestCount === 1) {
        const response: AxiosResponse = {
          data: { message: 'Unauthenticated.' },
          status: 401,
          statusText: 'Unauthorized',
          headers: new AxiosHeaders(),
          config,
        }
        throw new AxiosError(
          'Unauthenticated.',
          AxiosError.ERR_BAD_REQUEST,
          config,
          undefined,
          response,
        )
      }

      return {
        data: { data: [] },
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        config,
      }
    }

    await expect(apiClient.get('/dashboard')).rejects.toMatchObject({
      message: 'Unauthenticated.',
      status: 401,
    })
    expect(onUnauthorized).toHaveBeenCalledOnce()

    await apiClient.get('/dashboard')
    expect(requestHeaders).toEqual(['Bearer private-session-token', undefined])
  })

  it('preserves Laravel 422 validation details as an ApiError', async () => {
    apiClient.defaults.adapter = errorAdapter(422, {
      message: 'The given data was invalid.',
      errors: { email: ['The email has already been taken.'] },
    })

    await expect(apiClient.post('/auth/register', {})).rejects.toMatchObject({
      message: 'The given data was invalid.',
      status: 422,
      validationErrors: { email: ['The email has already been taken.'] },
    })
  })
})
