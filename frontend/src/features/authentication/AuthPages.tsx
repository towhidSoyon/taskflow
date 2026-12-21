import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, CheckCircle2, Eye, EyeOff, ListChecks } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'

import { useAuth } from '@/features/authentication/AuthContext'
import type { RegistrationDetails } from '@/features/authentication/authApi'
import { ApiError } from '@/lib/api/apiError'

const emailSchema = z.string().trim().email('Enter a valid email address.')
const isWithinBcryptPasswordLimit = (password: string) =>
  new TextEncoder().encode(password).byteLength <= 72
const bcryptPasswordLimitMessage = 'Password must be 72 UTF-8 bytes or fewer.'
const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, 'Enter your password.')
    .refine(isWithinBcryptPasswordLimit, bcryptPasswordLimitMessage),
})
const registrationSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Enter your name.')
      .max(255, 'Name must be 255 characters or fewer.'),
    email: emailSchema,
    password: z
      .string()
      .min(8, 'Use at least 8 characters.')
      .refine(isWithinBcryptPasswordLimit, bcryptPasswordLimitMessage),
    password_confirmation: z.string(),
  })
  .refine((value) => value.password === value.password_confirmation, {
    message: 'Passwords do not match.',
    path: ['password_confirmation'],
  })

type LoginFormValues = z.infer<typeof loginSchema>
type RegistrationFormValues = z.infer<typeof registrationSchema>
type AuthField = 'email' | 'name' | 'password' | 'password_confirmation'

function getReturnPath(state: unknown): string {
  if (typeof state !== 'object' || state === null || !('from' in state)) return '/'

  const from = state.from
  return typeof from === 'string' &&
    from.startsWith('/') &&
    !from.startsWith('//') &&
    !from.startsWith('/\\')
    ? from
    : '/'
}

function applyApiErrors(
  error: unknown,
  setError: (field: AuthField, message: string) => void,
): string | null {
  if (!(error instanceof ApiError)) {
    return 'Something went wrong. Please try again.'
  }

  const errors = error.validationErrors
  if (errors) {
    for (const field of ['name', 'email', 'password', 'password_confirmation'] as const) {
      const message = errors[field]?.[0]
      if (message) setError(field, message)
    }
  }

  if (error.status === 401) return 'The email or password you entered is incorrect.'
  if (error.status === 422 && errors) return null
  return error.message || 'Unable to complete your request. Please try again.'
}

function AuthBrand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-xl bg-indigo-600 text-white">
        <ListChecks aria-hidden="true" size={20} />
      </span>
      <span className="text-lg font-bold tracking-tight text-slate-950">TaskFlow</span>
    </div>
  )
}

function AuthFrame({ children, mode }: { children: React.ReactNode; mode: 'login' | 'register' }) {
  return (
    <main className="auth-page min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto grid min-h-screen max-w-7xl items-center gap-12 px-5 py-10 lg:grid-cols-[1fr_0.85fr] lg:px-12">
        <section className="hidden max-w-xl lg:block">
          <AuthBrand />
          <p className="mt-16 text-sm font-semibold uppercase tracking-[0.18em] text-indigo-600">
            Make room for meaningful work
          </p>
          <h1 className="mt-5 text-5xl font-semibold leading-[1.12] tracking-tight text-slate-950">
            A calmer way to move your projects forward.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-slate-600">
            Keep your projects and tasks in one clear place, so your team always knows what matters
            next.
          </p>
          <div className="mt-10 flex items-center gap-3 text-sm text-slate-600">
            <CheckCircle2 aria-hidden="true" className="text-emerald-600" size={19} />A focused
            workspace for your team
          </div>
        </section>

        <section className="mx-auto w-full max-w-md">
          <div className="mb-9 lg:hidden">
            <AuthBrand />
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
            {children}
          </div>
          <p className="mt-6 text-center text-xs text-slate-500">
            {mode === 'login' ? 'Your work, ready when you are.' : 'Simple planning starts here.'}
          </p>
        </section>
      </div>
    </main>
  )
}

function FormField({
  id,
  label,
  error,
  type = 'text',
  autoComplete,
  ...inputProps
}: React.ComponentProps<'input'> & {
  id: string
  label: string
  error?: string | undefined
}) {
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'
  const inputType = isPassword && visible ? 'text' : type

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="relative">
        <input
          {...inputProps}
          id={id}
          type={inputType}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 aria-[invalid=true]:border-rose-500 aria-[invalid=true]:focus:ring-rose-100"
        />
        {isPassword ? (
          <button
            type="button"
            className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-500 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-indigo-600"
            aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            onClick={() => setVisible((current) => !current)}
          >
            {visible ? (
              <EyeOff aria-hidden="true" size={18} />
            ) : (
              <Eye aria-hidden="true" size={18} />
            )}
          </button>
        ) : null}
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-rose-700">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export function LoginPage() {
  const { signIn, logoutError } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [apiError, setApiError] = useState<string | null>(logoutError)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema), mode: 'onTouched' })

  const onSubmit = handleSubmit(async (values) => {
    setApiError(null)
    try {
      await signIn(values)
      navigate(getReturnPath(location.state), { replace: true })
    } catch (error) {
      setApiError(
        applyApiErrors(error, (field, message) => {
          if (field === 'email' || field === 'password') {
            setError(field, { message })
          }
        }),
      )
    }
  })

  return (
    <AuthFrame mode="login">
      <h2 className="text-2xl font-semibold tracking-tight">Welcome back</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Sign in to pick up where you left off.
      </p>
      <form className="mt-7 space-y-5" noValidate onSubmit={onSubmit}>
        {apiError ? (
          <div
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
            role="alert"
          >
            {apiError}
          </div>
        ) : null}
        <FormField
          {...register('email')}
          id="login-email"
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          error={errors.email?.message}
        />
        <FormField
          {...register('password')}
          id="login-password"
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          error={errors.password?.message}
        />
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Signing in…' : 'Sign in'}
          {!isSubmitting ? <ArrowRight aria-hidden="true" size={17} /> : null}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        New to TaskFlow?{' '}
        <Link className="font-semibold text-indigo-700 hover:text-indigo-900" to="/register">
          Create an account
        </Link>
      </p>
    </AuthFrame>
  )
}

export function RegisterPage() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const [apiError, setApiError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegistrationFormValues>({
    resolver: zodResolver(registrationSchema),
    mode: 'onTouched',
  })

  const onSubmit = handleSubmit(async (values) => {
    setApiError(null)
    try {
      const registration: RegistrationDetails = values
      await signUp(registration)
      navigate('/', { replace: true })
    } catch (error) {
      setApiError(applyApiErrors(error, (field, message) => setError(field, { message })))
    }
  })

  return (
    <AuthFrame mode="register">
      <h2 className="text-2xl font-semibold tracking-tight">Create your account</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Start organizing your projects with TaskFlow.
      </p>
      <form className="mt-7 space-y-4" noValidate onSubmit={onSubmit}>
        {apiError ? (
          <div
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
            role="alert"
          >
            {apiError}
          </div>
        ) : null}
        <FormField
          {...register('name')}
          id="register-name"
          label="Full name"
          autoComplete="name"
          placeholder="Ada Lovelace"
          error={errors.name?.message}
        />
        <FormField
          {...register('email')}
          id="register-email"
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          error={errors.email?.message}
        />
        <FormField
          {...register('password')}
          id="register-password"
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          error={errors.password?.message}
        />
        <FormField
          {...register('password_confirmation')}
          id="register-confirm-password"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          placeholder="Enter your password again"
          error={errors.password_confirmation?.message}
        />
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Creating account…' : 'Create account'}
          {!isSubmitting ? <ArrowRight aria-hidden="true" size={17} /> : null}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link className="font-semibold text-indigo-700 hover:text-indigo-900" to="/login">
          Sign in
        </Link>
      </p>
    </AuthFrame>
  )
}
