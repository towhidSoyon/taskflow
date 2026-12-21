interface ErrorStateProps {
  message: string
  onRetry?: () => void
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="rounded-md border border-red-200 bg-red-50 p-4 text-red-800" role="alert">
      <p>{message}</p>
      {onRetry ? (
        <button
          className="mt-3 rounded border border-red-300 px-3 py-1 text-sm hover:bg-red-100"
          onClick={onRetry}
          type="button"
        >
          Try again
        </button>
      ) : null}
    </div>
  )
}
