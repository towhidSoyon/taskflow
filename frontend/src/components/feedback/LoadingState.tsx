interface LoadingStateProps {
  label?: string
}

export function LoadingState({ label = 'Loading...' }: LoadingStateProps) {
  return (
    <div className="py-8 text-center text-sm text-slate-600" role="status" aria-live="polite">
      {label}
    </div>
  )
}
