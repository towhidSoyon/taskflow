import axios from 'axios'

export type ValidationErrors = Record<string, string[]>

interface ApiErrorPayload {
  message?: string
  errors?: ValidationErrors
}

export class ApiError extends Error {
  readonly status: number | undefined
  readonly validationErrors: ValidationErrors | undefined

  constructor(
    message: string,
    status: number | undefined,
    validationErrors: ValidationErrors | undefined,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.validationErrors = validationErrors
  }
}

export function toApiError(error: unknown): ApiError {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    return new ApiError(
      error.response?.data?.message ?? error.message,
      error.response?.status,
      error.response?.data?.errors,
    )
  }

  if (error instanceof Error) {
    return new ApiError(error.message, undefined, undefined)
  }

  return new ApiError('An unexpected error occurred.', undefined, undefined)
}
