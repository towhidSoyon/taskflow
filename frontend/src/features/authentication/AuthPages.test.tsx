import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppLayout } from '@/app/layouts/AppLayout'
import { AuthProvider } from '@/features/authentication/AuthProvider'
import { LoginPage, RegisterPage } from '@/features/authentication/AuthPages'
import { ProtectedRoute, PublicOnlyRoute } from '@/features/authentication/AuthRoutes'
import { ApiError } from '@/lib/api/apiError'
import { apiClient, setApiAccessToken } from '@/lib/api/apiClient'

const originalApiAdapter = apiClient.defaults.adapter ?? 'xhr'

afterEach(() => {
  apiClient.defaults.adapter = originalApiAdapter
  setApiAccessToken(null)
})

const authApi = vi.hoisted(() => ({
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  getAuthenticatedUser: vi.fn(),
}))

vi.mock('@/features/authentication/authApi', () => authApi)

function Workspace() {
  return (
    <>
      <h1>Authenticated workspace</h1>
      <Link to="/login">Open login</Link>
      <Link to="/register">Open registration</Link>
    </>
  )
}

function TestApp({
  initialPath = '/login',
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
}: {
  initialPath?: string
  queryClient?: QueryClient
}) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route element={<PublicOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>
            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<AppLayout />}>
                <Route index element={<Workspace />} />
                <Route path="private" element={<Workspace />} />
              </Route>
            </Route>
            <Route path="*" element={<Outlet />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}

const user = {
  id: 8,
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  email_verified_at: null,
}

describe('authentication screens and route guards', () => {
  beforeEach(() => {
    authApi.login.mockReset()
    authApi.register.mockReset()
    authApi.logout.mockReset()
    authApi.getAuthenticatedUser.mockReset()
  })

  it('redirects protected pages to login and returns to the requested page after login', async () => {
    const userInteraction = userEvent.setup()
    authApi.login.mockResolvedValue({ access_token: 'session-token', token_type: 'Bearer', user })
    render(<TestApp initialPath="/private" />)

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    await userInteraction.type(screen.getByLabelText('Email address'), user.email)
    await userInteraction.type(screen.getByLabelText('Password'), 'secret-password')
    await userInteraction.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(
      await screen.findByRole('heading', { name: 'Authenticated workspace' }),
    ).toBeInTheDocument()
    expect(authApi.login).toHaveBeenCalledWith({
      email: user.email,
      password: 'secret-password',
    })

    await userInteraction.click(screen.getByRole('link', { name: 'Open registration' }))
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Authenticated workspace' })).toBeInTheDocument()
    })
  })

  it('shows local field errors and a useful 401 message on login', async () => {
    const userInteraction = userEvent.setup()
    authApi.login.mockRejectedValue(new ApiError('Invalid email or password.', 401, undefined))
    render(<TestApp />)

    await userInteraction.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument()
    expect(authApi.login).not.toHaveBeenCalled()

    await userInteraction.type(screen.getByLabelText('Email address'), user.email)
    await userInteraction.type(screen.getByLabelText('Password'), 'incorrect-password')
    await userInteraction.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The email or password you entered is incorrect.',
    )
  })

  it('registers with confirmed password and displays Laravel 422 field errors', async () => {
    const userInteraction = userEvent.setup()
    authApi.register.mockRejectedValue(
      new ApiError('The given data was invalid.', 422, {
        email: ['The email has already been taken.'],
      }),
    )
    render(<TestApp initialPath="/register" />)

    await userInteraction.type(screen.getByLabelText('Full name'), user.name)
    await userInteraction.type(screen.getByLabelText('Email address'), user.email)
    await userInteraction.type(screen.getByLabelText('Password'), 'secret-password')
    await userInteraction.type(screen.getByLabelText('Confirm password'), 'secret-password')
    await userInteraction.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('The email has already been taken.')).toBeInTheDocument()
    expect(authApi.register).toHaveBeenCalledWith({
      name: user.name,
      email: user.email,
      password: 'secret-password',
      password_confirmation: 'secret-password',
    })
  })

  it('rejects passwords that exceed bcrypt’s UTF-8 byte limit', async () => {
    const userInteraction = userEvent.setup()
    const longPassword = 'é'.repeat(37)
    render(<TestApp initialPath="/register" />)

    await userInteraction.type(screen.getByLabelText('Full name'), user.name)
    await userInteraction.type(screen.getByLabelText('Email address'), user.email)
    await userInteraction.type(screen.getByLabelText('Password'), longPassword)
    await userInteraction.type(screen.getByLabelText('Confirm password'), longPassword)
    await userInteraction.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Password must be 72 UTF-8 bytes or fewer.')).toBeInTheDocument()
    expect(authApi.register).not.toHaveBeenCalled()
  })

  it('creates an account and enters the authenticated workspace', async () => {
    const userInteraction = userEvent.setup()
    authApi.register.mockResolvedValue({
      access_token: 'new-session-token',
      token_type: 'Bearer',
      user,
    })
    render(<TestApp initialPath="/register" />)

    await userInteraction.type(screen.getByLabelText('Full name'), user.name)
    await userInteraction.type(screen.getByLabelText('Email address'), user.email)
    await userInteraction.type(screen.getByLabelText('Password'), 'secret-password')
    await userInteraction.type(screen.getByLabelText('Confirm password'), 'different-password')
    await userInteraction.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument()
    expect(authApi.register).not.toHaveBeenCalled()

    await userInteraction.clear(screen.getByLabelText('Confirm password'))
    await userInteraction.type(screen.getByLabelText('Confirm password'), 'secret-password')
    await userInteraction.click(screen.getByRole('button', { name: 'Create account' }))

    expect(
      await screen.findByRole('heading', { name: 'Authenticated workspace' }),
    ).toBeInTheDocument()
    expect(authApi.register).toHaveBeenCalledWith({
      name: user.name,
      email: user.email,
      password: 'secret-password',
      password_confirmation: 'secret-password',
    })
  })

  it('signs out and sends the user back to login', async () => {
    const userInteraction = userEvent.setup()
    const queryClient = new QueryClient()
    queryClient.setQueryData(['private-data'], { email: user.email })
    authApi.login.mockResolvedValue({ access_token: 'session-token', token_type: 'Bearer', user })
    authApi.logout.mockResolvedValue(undefined)
    render(<TestApp queryClient={queryClient} />)

    await userInteraction.type(screen.getByLabelText('Email address'), user.email)
    await userInteraction.type(screen.getByLabelText('Password'), 'secret-password')
    await userInteraction.click(screen.getByRole('button', { name: 'Sign in' }))
    await screen.findByRole('heading', { name: 'Authenticated workspace' })
    await userInteraction.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    expect(authApi.logout).toHaveBeenCalledOnce()
    expect(queryClient.getQueryData(['private-data'])).toBeUndefined()
  })

  it('clears the local session and private cache when server logout fails', async () => {
    const userInteraction = userEvent.setup()
    const queryClient = new QueryClient()
    authApi.login.mockResolvedValue({ access_token: 'session-token', token_type: 'Bearer', user })
    authApi.logout.mockRejectedValue(new Error('The logout request failed.'))
    render(<TestApp queryClient={queryClient} />)

    await userInteraction.type(screen.getByLabelText('Email address'), user.email)
    await userInteraction.type(screen.getByLabelText('Password'), 'secret-password')
    await userInteraction.click(screen.getByRole('button', { name: 'Sign in' }))
    await screen.findByRole('heading', { name: 'Authenticated workspace' })
    queryClient.setQueryData(['private-data'], { email: user.email })

    await userInteraction.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent('The logout request failed.')
    expect(queryClient.getQueryData(['private-data'])).toBeUndefined()
    expect(authApi.logout).toHaveBeenCalledOnce()
  })

  it('clears private query data and auth state after an authenticated 401', async () => {
    const userInteraction = userEvent.setup()
    const queryClient = new QueryClient()
    queryClient.setQueryData(['private-data'], { email: user.email })
    authApi.login.mockResolvedValue({ access_token: 'session-token', token_type: 'Bearer', user })
    apiClient.defaults.adapter = async (config) => {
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
    render(<TestApp queryClient={queryClient} />)

    await userInteraction.type(screen.getByLabelText('Email address'), user.email)
    await userInteraction.type(screen.getByLabelText('Password'), 'secret-password')
    await userInteraction.click(screen.getByRole('button', { name: 'Sign in' }))
    await screen.findByRole('heading', { name: 'Authenticated workspace' })

    await expect(apiClient.get('/auth/me')).rejects.toMatchObject({ status: 401 })
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    expect(queryClient.getQueryData(['private-data'])).toBeUndefined()
  })
})
